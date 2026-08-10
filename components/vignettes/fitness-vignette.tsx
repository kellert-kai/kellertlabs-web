"use client";

import { useMemo } from "react";

import { createAutonomousPlayer } from "@/lib/pose/autonomous";
import { NEUTRAL } from "@/lib/pose/autonomous-keyframes";
import type { OverlayApi } from "@/lib/pose/renderer";
import { lerpPose, solve } from "@/lib/pose/rig";
import { L, createFrame, type Frame } from "@/lib/pose/skeleton";

import { VignetteCanvas, type Drive, type DriveResult } from "./vignette-canvas";

/**
 * Fitness: no two reps alike.
 *
 * The row asks what a rep is actually worth, and answers that a count is close
 * to the least informative thing you can record about a set. So this vignette
 * counts dutifully, and the instrument underneath shows that the reps it
 * counted were not the same movement twice.
 *
 * Three arrangements keep that from being a caption over a decorative wave:
 *
 *   1. The variation is applied in POSE space, before solve(), by scaling the
 *      whole squat back toward NEUTRAL. "No two reps alike" is therefore a
 *      property of the drawn rig: the pelvis really does stop at a different
 *      height each rep, and the knee, the leg foreshortening and the arm
 *      counterbalance all scale with it, because they are one pose.
 *   2. Every number printed is measured back OUT of the solved frames by a
 *      hysteresis detector that has never seen the variation table. It counts
 *      descend-then-ascend cycles in the pelvis, and times them on a stopwatch.
 *   3. The summary only claims the reps differed when the measurement supports
 *      it. Run past rep 5 and the table repeats, the measured depths stop being
 *      distinguishable, and the line quietly changes to the plain spread. An
 *      instrument that cannot report a boring result is not an instrument.
 *
 * Input: one real button, which is the cause on every device including a
 * keyboard. Hovering the figure is an ADDITIONAL cause where a pointer can
 * genuinely hover. This one is deliberately not scroll-scrubbed: the MMA row
 * next door already scrubs, and a set is something you start, not something you
 * drag through.
 */

/* -------------------------------------------------------------- the table */

/**
 * Five reps, then it repeats. Deterministic, so the vignette says the same
 * thing to every visitor and to every screenshot in the verification set.
 *
 * DEPTH scales the whole squat toward NEUTRAL: 0.88 is a rep that stopped 12%
 * short. It is applied as a pose blend rather than by editing rootY alone,
 * because a shallower squat is not a body that dropped less with the same bent
 * legs, it is less of the entire movement.
 *
 * TEMPO stretches the rep in time. 1.18 is a rep that took 18% longer to
 * complete, which the stopwatch below then measures independently.
 *
 * Both only ever change at a phase wrap, and the squat segment starts and ends
 * on the identical NEUTRAL pose (see SEGMENTS in autonomous-keyframes.ts), so
 * the switch from one rep's settings to the next lands on a frame where both
 * settings produce the same pose. That is why the figure never steps.
 */
const DEPTH_SCALE = [1.0, 0.93, 1.04, 0.88, 0.97];
const TEMPO_SCALE = [1.0, 1.12, 0.92, 1.18, 0.95];

/* ------------------------------------------------------ the measured scale */

/**
 * Pelvis height above the ankles, in TORSO lengths, read off a solved frame.
 *
 * Torso is the denominator for a reason: mid-shoulder to mid-hip is the spine
 * segment, which is the one length in the rig that no pose can change. Every
 * limb foreshortens (`lLegScale` shortens the leg by up to 19% at the bottom of
 * a squat, which is what makes a front-on squat read as a squat at all), so a
 * leg-based scale would shrink exactly when the thing being measured moves.
 *
 * Working in torso units also means every threshold below is a ratio rather
 * than a coordinate, so nothing here breaks if the figure is ever re-proportioned.
 */
function hipHeight(f: Frame): number {
  const hipX = (f.xy[L.L_HIP * 2] + f.xy[L.R_HIP * 2]) / 2;
  const hipY = (f.xy[L.L_HIP * 2 + 1] + f.xy[L.R_HIP * 2 + 1]) / 2;
  const shX = (f.xy[L.L_SHOULDER * 2] + f.xy[L.R_SHOULDER * 2]) / 2;
  const shY = (f.xy[L.L_SHOULDER * 2 + 1] + f.xy[L.R_SHOULDER * 2 + 1]) / 2;
  const ankleY = (f.xy[L.L_ANKLE * 2 + 1] + f.xy[L.R_ANKLE * 2 + 1]) / 2;
  return (ankleY - hipY) / Math.hypot(shX - hipX, shY - hipY);
}

/**
 * Standing hip height for THIS rig, measured once from a solved NEUTRAL rather
 * than typed in. Descent is `STANDING - hipHeight(frame)`, so it is 0 at the
 * top of every rep by construction, and no running baseline has to be guessed
 * from a stream that starts wherever the reader left the figure.
 */
const STANDING = hipHeight(solve(NEUTRAL, createFrame()));

/**
 * Hysteresis band for the rep detector, in torso units of descent.
 *
 * A full authored squat measures about 0.35 here and the shallowest rep in the
 * table about 0.30, so ENTER at 0.15 is crossed by every rep with a factor of
 * two in hand, and would still be crossed by a rep 40% shallower than anything
 * the table produces. EXIT at 0.05 is the top: the pelvis returns to exactly
 * zero descent at each wrap, so the ascent crossing is unambiguous.
 *
 * The gap between them is what makes this a detector rather than a threshold.
 * A single line would emit a burst of boundaries every time the trace wobbled
 * across it, and a stopwatch driven by that would print nonsense.
 */
const ENTER = 0.15;
const EXIT = 0.05;

/** Below this play weight the set is over: figure stopped, trace frozen. */
const RUN_FLOOR = 0.02;

/* ------------------------------------------------------------- the trace */

/** Samples per second of set time. Fixed, so the window is a duration and not
 *  a frame count that means 8 s at 60 Hz and 4 s at 120 Hz. */
const SAMPLE_HZ = 60;
const SAMPLE_DT = 1 / SAMPLE_HZ;
/** 8 seconds of history: between two and three reps, which is enough to see
 *  one rep against its neighbour without the trace becoming wallpaper. */
const TRACE_N = SAMPLE_HZ * 8;
/** Descent, in torso units, at the bottom of the plotted band. A full rep
 *  reaches about 0.35, so the deepest rep uses most of the band and a rep 12%
 *  shallower is visibly short of it. */
const TRACE_FULL = 0.4;
/** Rep boundaries kept for the tick marks. More than can fit in the window. */
const MARK_N = 8;

/** Chalk. Mode is "idle" here and always: an autonomous figure is a claim, and
 *  --color-live means something is being measured on YOUR body right now. */
const CHALK = "#F2F4F5";

/** Before a set has been run, and after one that counted nothing. Worth passing
 *  to the server twin as its `readout` prop (static.tsx takes one), so the swap
 *  from twin to canvas changes no text. */
const IDLE_READOUT = "SET IDLE · 0 REPS";

/**
 * The site's mono stack, resolved from the document once and cached.
 *
 * `ctx.font` does NOT substitute custom properties. Assigning
 * `12px var(--font-plex-mono), monospace` is rejected as an invalid font
 * shorthand and silently leaves the context at its 10px sans-serif default,
 * which is verified Chrome behaviour rather than a guess. Reading the computed
 * custom property gives the real stack ("IBM Plex Mono", ...) and ctx.font
 * accepts that.
 *
 * Read once, lazily, and never again: the ticker's contract is that a
 * subscriber measures nothing during the write phase, and this is a style read.
 */
let monoStack = "";
function monoFont(px: number): string {
  if (!monoStack) {
    monoStack =
      getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim() ||
      "ui-monospace, Menlo, monospace";
  }
  return `500 ${px}px ${monoStack}`;
}

/* -------------------------------------------------------------- the state */

type SetRun = ReturnType<typeof createRun>;

function createRun() {
  return {
    player: createAutonomousPlayer(),
    /** The frame handed to the renderer, and the frame every number is read
     *  from. One object, rewritten in place, like the rest of this pipeline. */
    frame: createFrame(),

    // --- motion ---
    /** 0..1 inside the current rep. */
    phase: 0,
    /** Monotonic since mount, and the index into the variation tables. */
    rep: 0,
    running: false,

    // --- measurement, reset at the start of each set ---
    /** Seconds of SET time: real elapsed seconds, but only while the set runs,
     *  so a pause between two reps is not charged to the second one. */
    clock: 0,
    /** True once the detector has seen the top of a rep since the set began. */
    armed: false,
    /** True once this rep has passed ENTER, i.e. it is genuinely a rep. */
    down: false,
    /** Clock at the last detected boundary. The stopwatch's zero. */
    boundaryClock: 0,
    /** Deepest descent seen so far in the rep under way. */
    peak: 0,
    reps: 0,
    depths: [] as number[],
    durations: [] as number[],

    // --- the trace ---
    trace: new Float32Array(TRACE_N),
    /** Total samples pushed this set. Doubles as the scroll position. */
    head: 0,
    sampleAcc: 0,
    marks: new Int32Array(MARK_N),
    markHead: 0,

    // --- the readout ---
    readout: IDLE_READOUT,
    readoutAcc: 0,
    dirty: false,
  };
}

/** A new set. The MEASUREMENT resets; the movement does not.
 *
 *  Deliberately asymmetric. Resetting `phase` would snap a figure frozen
 *  mid-descent back to standing, and resetting `rep` would step the depth scale
 *  in the middle of a rep, which is the one moment the pose blend is visible.
 *  So the figure carries on from wherever the reader left it, and the detector
 *  simply refuses to count until it has seen the top (see `armed`), which means
 *  a set never opens with half a rep it did not watch. */
function beginSet(s: SetRun) {
  s.clock = 0;
  s.armed = false;
  s.down = false;
  s.boundaryClock = 0;
  s.peak = 0;
  s.reps = 0;
  s.depths.length = 0;
  s.durations.length = 0;
  s.head = 0;
  s.markHead = 0;
  s.sampleAcc = 0;
  s.dirty = true;
}

/* ------------------------------------------------------------ the readout */

/** Signed whole percent, without the "-0%" that Math.round hands back for a
 *  small negative. */
function pct(v: number): string {
  const n = Math.round(v);
  return n > 0 ? `+${n}%` : n < 0 ? `${n}%` : "0%";
}

/**
 * Does the measurement support "no two alike"?
 *
 * Sorted depths, adjacent gaps, every gap at least one percentage point of the
 * reference rep. One point is the resolution the readout prints at, so this
 * asks precisely: would any two of these reps print the same depth. Past rep 5
 * the table repeats and the answer becomes no, which is the point of asking.
 */
function allDistinct(depths: number[]): boolean {
  if (depths.length < 2) return false;
  const sorted = depths.slice().sort((a, b) => a - b);
  const ref = depths[0];
  for (let i = 1; i < sorted.length; i++) {
    if ((sorted[i] - sorted[i - 1]) / ref < 0.01) return false;
  }
  return true;
}

function readoutFor(s: SetRun): string {
  if (s.running) {
    // Nothing has been counted yet, so the only honest fields are which rep is
    // under way and how long it has been under way for.
    if (s.reps === 0) return `REP 1 UNDER WAY · ${(s.clock - s.boundaryClock).toFixed(1)} S`;
    // The last COMPLETED rep, held until the next one completes. A field that
    // changes at frame rate is not a reading, it is noise with a decimal point.
    const i = s.reps - 1;
    return `REP ${s.reps} · ${s.durations[i].toFixed(1)} S · DEPTH ${pct(
      ((s.depths[i] - s.depths[0]) / s.depths[0]) * 100,
    )}`;
  }

  if (s.reps === 0) return IDLE_READOUT;
  if (s.reps === 1) return `1 REP · ${s.durations[0].toFixed(1)} S`;

  let min = Infinity;
  let max = -Infinity;
  for (const d of s.depths) {
    if (d < min) min = d;
    if (d > max) max = d;
  }
  const spread = Math.round(((max - min) / s.depths[0]) * 100);
  return allDistinct(s.depths)
    ? `${s.reps} REPS · NO TWO ALIKE · SPREAD ${spread}%`
    : `${s.reps} REPS · DEPTH SPREAD ${spread}%`;
}

/* --------------------------------------------------------------- the loop */

function createFitnessDrive(): Drive {
  const s = createRun();

  /**
   * The instrument: a scrolling pelvis-height trace with a tick at each
   * detected rep boundary.
   *
   * Geometry comes from the canvas rather than from `figH`, on purpose. The
   * renderer's fit chases the figure's bounding box, and a squatting figure's
   * box shrinks as the head comes down, so figH breathes by about a tenth over
   * a rep. A ruled instrument that breathed with it would be unreadable as a
   * measurement. Stroke weight still scales with figH, where a few percent of
   * drift is invisible.
   *
   * Nothing numeric is drawn here. Rule 2 of the canvas glue is that every
   * number the canvas shows is duplicated as real DOM text, and the cheapest
   * way to keep that true is for the canvas to show no numbers at all.
   */
  const overlay = (o: OverlayApi) => {
    const { ctx, figH, cssW, cssH } = o;
    const w = Math.min(cssW * 0.78, cssH * 0.78);
    const x0 = (cssW - w) / 2;
    // The standing line sits just under the feet, so the trace hangs off the
    // ground the figure is standing on rather than floating in the corner.
    const yStand = Math.round(cssH * 0.845) + 0.5;
    const band = cssH * 0.125;

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Standing reference. Faint: it is the axis, not the reading.
    ctx.strokeStyle = CHALK;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.moveTo(x0, yStand);
    ctx.lineTo(x0 + w, yStand);
    ctx.stroke();

    // A word, not a number: it names the axis without owing the readout a
    // duplicate. Set after the font, because Chrome resets letterSpacing when
    // `font` is assigned; the renderer's save/restore keeps it out of the next
    // draw either way.
    ctx.font = monoFont(Math.max(8, cssH * 0.026));
    ctx.letterSpacing = "0.16em";
    ctx.fillStyle = CHALK;
    ctx.globalAlpha = 0.32;
    ctx.fillText("PELVIS", x0, yStand - cssH * 0.022);
    ctx.letterSpacing = "0px";

    // Newest sample pinned to the right edge, older ones marching left and
    // falling off after TRACE_N of them. That is a chart recorder, and it is
    // legible without a time axis because the ticks below carry the beat.
    const xAt = (abs: number) => x0 + w * (1 - (s.head - 1 - abs) / (TRACE_N - 1));

    const n = Math.min(s.head, TRACE_N);
    if (n > 1) {
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = Math.max(1, figH * 0.007);
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const abs = s.head - n + k;
        const v = Math.min(1, Math.max(0, s.trace[abs % TRACE_N] / TRACE_FULL));
        const y = yStand + v * band;
        if (k === 0) ctx.moveTo(xAt(abs), y);
        else ctx.lineTo(xAt(abs), y);
      }
      ctx.stroke();
    }

    // Rep boundaries. Each one is a moment the detector fired, not a moment
    // the table said so, which is why they do not sit on an even spacing.
    const marks = Math.min(s.markHead, MARK_N);
    ctx.lineWidth = 1;
    for (let k = 0; k < marks; k++) {
      const abs = s.marks[(s.markHead - marks + k) % MARK_N];
      if (s.head - 1 - abs > TRACE_N - 1) continue;
      const x = Math.round(xAt(abs)) + 0.5;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(x, yStand - band * 0.16);
      ctx.lineTo(x, yStand + band * 0.12);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
  };

  // One result object, mutated. The glue reads it and lets go inside the same
  // frame, and a fresh object per frame per vignette is the kind of garbage the
  // ticker was arranged to avoid.
  const result: DriveResult = { frame: s.frame, overlay, readout: undefined };

  return (tick, api) => {
    // --- cause ------------------------------------------------------------
    // The button is the cause everywhere, which is what makes this reachable by
    // touch and by keyboard on identical terms. Hover is an EXTRA cause, and
    // only where a pointer can genuinely hover: on a phone `pointerenter` fires
    // on a tap, and a figure that starts a set because you touched it while
    // scrolling is a figure that runs sets nobody asked for.
    api.setPlayTarget(api.pressed || (api.hovering && !api.coarse) ? 1 : 0);

    const play = api.play;
    const running = play > RUN_FLOOR;
    if (running !== s.running) {
      if (running) beginSet(s);
      s.running = running;
      s.dirty = true;
    }

    // --- the movement -----------------------------------------------------
    if (running) {
      // Time is warped per rep here rather than per frame, so the rate is
      // constant within a rep and the stopwatch has something honest to find.
      // `play` is in the numerator, so a set that is decelerating draws slower
      // AND takes longer, which is what the measured duration then reports.
      const tempo = TEMPO_SCALE[s.rep % TEMPO_SCALE.length];
      s.phase += (tick.dt * play) / (api.segments.squat.span * tempo);
      while (s.phase >= 1) {
        s.phase -= 1;
        s.rep++;
      }
    }

    // The variation, in pose space, before solve(). Blending the segment pose
    // back toward NEUTRAL scales the whole descent: pelvis drop, thigh and shin
    // flexion, the leg foreshortening that keeps the feet planted, the arm
    // counterbalance and the depth cues, all by the same factor and all still
    // anatomically consistent, because the rig cannot produce a broken bone
    // length no matter what angles it is handed.
    solve(
      lerpPose(
        NEUTRAL,
        s.player.poseAtSegment("squat", s.phase),
        DEPTH_SCALE[s.rep % DEPTH_SCALE.length],
      ),
      s.frame,
    );

    // --- the measurement --------------------------------------------------
    // Everything below reads the frame that was just solved, which is the frame
    // about to be drawn. None of it can see the tables above.
    if (running) {
      s.clock += tick.dt;
      const descent = STANDING - hipHeight(s.frame);

      if (!s.armed) {
        // Wait for the top before counting anything. A set resumed mid-descent
        // would otherwise book the tail of a rep it never watched as rep 1, and
        // rep 1 is the depth reference every later percentage is quoted against.
        if (descent <= EXIT) {
          s.armed = true;
          s.boundaryClock = s.clock;
          s.peak = 0;
        }
      } else {
        // Peak tracked every frame rather than every trace sample: the bottom
        // of a rep is one instant, and a 60 Hz recorder can walk straight past
        // it on a 120 Hz display.
        if (descent > s.peak) s.peak = descent;

        if (!s.down) {
          if (descent >= ENTER) s.down = true;
        } else if (descent <= EXIT) {
          // A full descend-then-ascend cycle. That, and only that, is a rep.
          s.reps++;
          s.durations.push(s.clock - s.boundaryClock);
          s.depths.push(s.peak);
          s.marks[s.markHead % MARK_N] = s.head;
          s.markHead++;
          s.boundaryClock = s.clock;
          s.peak = 0;
          s.down = false;
          s.dirty = true;
        }
      }

      // Resampled to a fixed rate so the window is 8 seconds on every machine.
      // dt is clamped to 0.05 upstream, so this runs at most three times.
      s.sampleAcc += tick.dt;
      while (s.sampleAcc >= SAMPLE_DT) {
        s.sampleAcc -= SAMPLE_DT;
        s.trace[s.head % TRACE_N] = descent;
        s.head++;
      }
    }

    // --- the readout ------------------------------------------------------
    // Rebuilt on an event or ten times a second, never per frame: the glue
    // paints at 4 Hz, so anything faster is a string allocated to be thrown
    // away. `undefined` leaves the previous line standing, by the glue's own
    // contract, which is what freezes the summary when the set stops.
    result.readout = undefined;
    s.readoutAcc += tick.dt;
    if (s.dirty || (running && s.readoutAcc >= 0.1)) {
      s.readoutAcc = 0;
      s.dirty = false;
      const next = readoutFor(s);
      if (next !== s.readout) {
        s.readout = next;
        result.readout = next;
      }
    }

    return result;
  };
}

export function FitnessVignette() {
  // Per instance, not per module. Two Fitness rows on one page would otherwise
  // share one rep counter and one trace, and the second would silently reset
  // the first's set.
  const drive = useMemo(() => createFitnessDrive(), []);

  return (
    <VignetteCanvas
      drive={drive}
      control={{ label: "Run the set" }}
      initialReadout={IDLE_READOUT}
    />
  );
}
