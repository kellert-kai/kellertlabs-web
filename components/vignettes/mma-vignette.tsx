"use client";

import { useState } from "react";

import type { OverlayApi } from "@/lib/pose/renderer";
import { SEGMENTS, createAutonomousPlayer } from "@/lib/pose/autonomous";
import { L, createFrame, dist, type Frame } from "@/lib/pose/skeleton";

import { VignetteCanvas, type Drive, type DriveResult } from "./vignette-canvas";

/**
 * MMA: the jab, held still and scrubbed by hand.
 *
 * The row asks whether a camera can see what a coach sees. A jab is the honest
 * test of that, because it is over in about a tenth of a second and the useful
 * part of it is timing rather than shape. So nothing here plays on its own. The
 * reader drags the punch through its own 0.98 seconds with the pointer, which is
 * the only way to actually LOOK at a strike, and the instrument reads out of the
 * frames as they go past.
 *
 * ---------------------------------------------------------------------------
 * WHAT THIS DOES NOT PRINT, AND WHY. Read this before adding a number.
 * ---------------------------------------------------------------------------
 *
 * The obvious reading for a jab is the kinetic chain: hips fire, shoulders
 * follow, hand arrives last, and the coaching value is the gap between those
 * three peaks. The stub that stood here was built to print exactly that, on the
 * condition that a sweep of the real rig showed it. It does not, and it cannot,
 * for two structural reasons that no keyframe edit could reach:
 *
 *   1. The hip line and the shoulder line are the SAME line. lib/pose/rig.ts
 *      steps the pelvis out at plus and minus 90 + `roll` from the root, and the
 *      shoulders out at plus and minus 90 + the same `roll` from the neck. One
 *      parameter carries both girdles, so the two lines are parallel in every
 *      pose the rig can hold. Swept across the jab at 245 samples, the largest
 *      difference between the two angles is 2e-5 degrees, which is float noise.
 *      Hip and shoulder peak in the same sample, 0.0 ms apart, by construction.
 *
 *   2. There are no per limb phase offsets anywhere in the player. Every one of
 *      the sixteen joint angles is driven by a single eased lerp per keyframe
 *      interval, so the lead hand peaks in that same sample too. Measured:
 *      hip 195.9 deg/s, shoulder 195.9 deg/s and hand 19.5 figure heights/s all
 *      peak at 284 ms. Separations 0.0 ms and 0.0 ms.
 *
 * A `HIP 0 MS · SHOULDER +24 MS · HAND +61 MS` line would therefore have been
 * three invented numbers on a page whose whole argument is that its numbers are
 * real. Sequencing is not in this data. Printing it would be a lie about the
 * rig, and worse, a lie about a body.
 *
 * So this measures what IS there, which is reach and its timing:
 *
 *   REACH   lead shoulder to lead wrist, over x, y and the depth channel,
 *           divided by the figure's own shoulder to ankle height. One number,
 *           read off whichever frame is currently on the canvas.
 *   IMPACT  the sweep's argmax of that reach. 440 ms, and it is a real maximum
 *           of a smooth curve rather than a threshold: at 121, 245, 490 and 981
 *           samples the answer rounds to 440, 440, 440 and 440 ms.
 *   RECOVER 980 ms, the end of the segment. Not a threshold either. Keyframes
 *           17 and 21 are the identical guard pose, so the hand is provably back
 *           where it started: swept at u = 0 against u approaching 1, the worst
 *           landmark difference is exactly 0.
 *
 * The finding underneath all of that, which is the row's own question answered
 * with a measurement: in the image plane alone this punch barely moves. Reach in
 * x and y swings 0.033 of a figure height across the whole strike. Add the depth
 * channel and it swings 0.516. A jab thrown at the lens is almost invisible to a
 * naive two dimensional reading, and obvious the moment depth is in the
 * measurement. That is why the traced arm below straightens without the glove
 * appearing to travel.
 *
 * Rules this file keeps:
 *
 *   - Chalk only, mode "idle". Nothing here is measured on the reader.
 *   - Every number drawn on the canvas is duplicated in the readout, which is
 *     real selectable text, because the canvas is aria-hidden.
 *   - Motion is caused. Even the marching dash on the strike arc is driven by
 *     the scrub position rather than by the clock, so it stops when the reader
 *     stops. An ambient loop beside body copy is banned on this site.
 *   - Zero React state per frame, near zero allocation per frame: the sweep is
 *     module scope, the overlay closure and the result object are built once,
 *     and the readout string is rebuilt only when a printed digit changes.
 */

/** Same chalk the renderer and readings.ts use. This file adds no colour. */
const CHALK = "#F2F4F5";

const TAU = Math.PI * 2;

/**
 * Sweep resolution.
 *
 * 245, not 240, and the three extra samples are load bearing. The jab segment is
 * exactly 980 ms long, so 245 samples is a grid of exactly 4.000 ms and every
 * keyframe boundary inside the punch (280, 440 and 640 ms) lands ON a sample
 * rather than between two. At 240 the same argmax reports 437 ms, which is the
 * grid missing the peak by less than one step. Printing 437 would have been
 * printing the sampler rather than the punch.
 */
const SWEEP_SAMPLES = 245;

/**
 * How much slower than real time the button plays the punch.
 *
 * A jab at 1x is a flicker, and the button exists for readers who cannot scrub:
 * keyboard users, and anyone on a touch device who wants to watch it rather than
 * scroll it. 4x gives just under four seconds a rep, slow enough to follow the
 * arm straighten and the playhead cross the impact mark.
 */
const PLAYBACK_SLOWDOWN = 4;

/** Below this the figure has no measurable height and the transform is noise. */
const MIN_SPAN = 1e-4;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Wrap into [0, 1). Handles negatives, which `% 1` does not. */
function wrap01(v: number): number {
  const r = v % 1;
  return r < 0 ? r + 1 : r;
}

/**
 * Lead hand reach, in the figure's own heights.
 *
 * The lead side is anatomical left: the jab is thrown with lUpper, lFore and
 * lArmScale in autonomous-keyframes.ts, and anatomical left sits at higher x on
 * a figure facing the camera.
 *
 * Three dimensional on purpose. The rig throws this punch down the depth axis,
 * so a shoulder to wrist distance taken in x and y alone reports a strike that
 * shortens as it extends, which is true of the projection and false of the
 * movement. `Frame.z` is documented as depth in roughly the same units as x, and
 * the renderer already treats it that way to shade limbs, so a three dimensional
 * length in those units is the same measurement the picture is drawn from.
 *
 * Divided by the figure's own shoulder to ankle span so the number survives the
 * fit transform, the canvas size, and any future change to the rig's scale.
 *
 * ONE definition, used by both the module scope sweep and the live readout, so
 * the headline numbers and the number under the reader's pointer cannot drift
 * apart.
 */
function reachOf(f: Frame): number {
  const h = dist(f, L.L_SHOULDER, L.L_ANKLE);
  if (h < MIN_SPAN) return 0;
  return (
    Math.hypot(
      f.xy[L.L_WRIST * 2] - f.xy[L.L_SHOULDER * 2],
      f.xy[L.L_WRIST * 2 + 1] - f.xy[L.L_SHOULDER * 2 + 1],
      f.z[L.L_WRIST] - f.z[L.L_SHOULDER],
    ) / h
  );
}

/**
 * The sweep, run once when this chunk evaluates.
 *
 * Module scope rather than per mount because it is a pure function of the
 * keyframes: 245 solves of a sixteen angle rig, well under a millisecond, and
 * the same answer for every instance. It uses its own player and its own Frame
 * rather than the glue's, because the glue's scratch Frame is the one the
 * renderer is about to draw and writing 245 poses through it would be a race
 * with the picture.
 */
const SWEEP = (() => {
  const player = createAutonomousPlayer();
  const frame = createFrame();
  const seg = SEGMENTS.jab;
  const spanMs = seg.span * 1000;

  /** Reach at each sample, in figure heights. Drives the trace and the argmax. */
  const reach = new Float32Array(SWEEP_SAMPLES);
  /** Lead shoulder, elbow and wrist at the impact sample, in normalized space. */
  const impactArm = new Float64Array(6);

  let impact = 0;
  for (let i = 0; i < SWEEP_SAMPLES; i++) {
    player.sampleSegment("jab", i / SWEEP_SAMPLES, frame);
    reach[i] = reachOf(frame);
    if (reach[i] > reach[impact]) impact = i;
  }

  // Re sampled rather than cached inside the loop, so the six numbers below are
  // the same pose the argmax chose and not a copy that drifted.
  player.sampleSegment("jab", impact / SWEEP_SAMPLES, frame);
  impactArm[0] = frame.xy[L.L_SHOULDER * 2];
  impactArm[1] = frame.xy[L.L_SHOULDER * 2 + 1];
  impactArm[2] = frame.xy[L.L_ELBOW * 2];
  impactArm[3] = frame.xy[L.L_ELBOW * 2 + 1];
  impactArm[4] = frame.xy[L.L_WRIST * 2];
  impactArm[5] = frame.xy[L.L_WRIST * 2 + 1];

  let lo = reach[0];
  let hi = reach[0];
  for (let i = 1; i < SWEEP_SAMPLES; i++) {
    if (reach[i] < lo) lo = reach[i];
    if (reach[i] > hi) hi = reach[i];
  }

  return {
    reach,
    impactArm,
    spanMs,
    /** Guard, the pose the segment both starts and ends on. */
    guardReach: reach[0],
    impactMs: (impact / SWEEP_SAMPLES) * spanMs,
    /**
     * Range of the reach curve, for the trace's vertical fit and the ring's
     * weight. Measured, not chosen. `hi` is also the peak reach, 0.79 figure
     * heights, which is why there is no separate field for it.
     */
    lo,
    hi,
  };
})();

/**
 * The one figure this file prints from the sweep rather than from the live
 * frame. Not typed in: change a duration or a keyframe and it moves with it.
 *
 * The whole sweep, measured 2026-08-11 and recorded here so a review can catch a
 * silent drift: guard reach 0.34 FIG, peak reach 0.79 FIG at 440 ms, segment
 * 980 ms, image plane reach swing 0.033 FIG against 0.516 FIG with depth,
 * elbow 0.118 FIG off the shoulder to wrist line at guard and 0.044 at impact.
 */
const IMPACT_MS = SWEEP.impactMs.toFixed(0);

/**
 * The readout line. Mono throughout, which is correct rather than a compromise:
 * every field in it is countable, and this site's rule is that mono is reserved
 * for exactly that.
 *
 * Three fields, and the third is chosen by a rule worth writing down.
 *
 * The canvas is aria-hidden, so every NUMBER it draws has to appear here. The
 * timeline's three marks therefore carry NAMES and no numbers, which keeps this
 * line short and is honest, because two of the three are already discoverable by
 * hand: drag to the left end and the live field reads SCRUB 0 MS, drag to the
 * right end and it reads 980. The impact is the one mark a reader cannot reach
 * by dragging to an edge, because finding it means hunting the maximum of a
 * curve. So it is the one that earns a field of its own.
 *
 * Length is a constraint here rather than an afterthought. The sibling vignettes
 * print 14 and 17 characters. Measured in the built page, this row's column is
 * 209px wide at a 1024px viewport, where 60 characters wrapped to four lines and
 * made the instrument's caption louder than the row's own copy. Forty three sits
 * on two lines at 1440, 768 and 390, and on three at that one cramped column.
 */
const line = (scrubMs: number, reach: number) =>
  `SCRUB ${scrubMs} MS · REACH ${reach.toFixed(2)} FIG · IMPACT ${IMPACT_MS} MS`;

/** What the slot says before the first frame lands, and true of the rig at rest. */
const GUARD_READOUT = line(0, SWEEP.guardReach);

/**
 * One drive, one closure, one mount. Built per component for the reason
 * mission-vignette.tsx is: module scope would hand the same scrub position to a
 * second mount and to React's development double mount.
 */
function createMmaDrive(): Drive {
  /**
   * Where the punch is, 0 to 1 through the segment. Written by the pointer,
   * read by the draw. This is the whole reason there is no React state here: a
   * setState per pointermove would put a re render on the render loop's thread.
   */
  let u = 0;
  /**
   * The last position the reader actually chose. When the pointer leaves, the
   * glue's play weight decays from 1 to 0 over about 300 ms and this gets
   * multiplied by it, so the punch rewinds to guard rather than freezing halfway
   * through a strike. A frozen mid punch reads as a broken animation; a
   * decelerating one reads as the movement settling.
   */
  let lastChosenU = 0;
  /**
   * Play clock offset for the button's loop, kept aligned to the pointer while
   * the reader scrubs so that releasing the pointer and letting the loop run
   * carries on from where they left the punch rather than jumping.
   */
  let playOffset = 0;

  /** The frame on the canvas, for the overlay's coordinate recovery. */
  let drawn: Frame | null = null;
  /** Reach of that frame. Measured once per frame, drawn and printed from here. */
  let liveReach = SWEEP.guardReach;

  let text = GUARD_READOUT;
  let shownMs = -1;
  let shownReach = -1;

  /**
   * The marks. Five, and every one of them is a measurement.
   *
   *   1. A ghost of the lead arm at the impact sample, so the reader can see how
   *      far the punch gets without having to scrub there.
   *   2. The live strike arc, shoulder through elbow to wrist, in the dashed
   *      chalk of lib/pose/readings.ts. Its dash offset is driven by the scrub
   *      rather than by the clock, so it marches only while the reader moves.
   *   3. A ring at the lead hand whose radius and weight come from the measured
   *      reach, normalized between the guard and the peak. readings.ts pulses
   *      its ring on a timer; a timer here would be ambient motion.
   *   4. A timeline under the figure: a 100 ms grid, three named marks below the
   *      rule at guard, impact and recover, and the reach curve traced above it
   *      from 0 up to the current scrub position.
   *   5. The playhead, crossing both halves at the current position.
   *
   * Drawn in the figure's own space. The renderer's fit transform is not
   * exported, but it is exactly recoverable: it is one scale plus one offset
   * applied to every landmark, and shoulder to ankle is the tallest and most
   * numerically stable pair on the body to read it off. Same recovery as
   * mission-vignette.tsx, for the same reason.
   */
  const overlay = (o: OverlayApi) => {
    const f = drawn;
    if (!f) return;

    const spanN = f.xy[L.L_ANKLE * 2 + 1] - f.xy[L.L_SHOULDER * 2 + 1];
    if (Math.abs(spanN) < MIN_SPAN) return;
    const scale = (o.y(L.L_ANKLE) - o.y(L.L_SHOULDER)) / spanN;
    const tx = o.x(L.L_ANKLE) - f.xy[L.L_ANKLE * 2] * scale;
    const ty = o.y(L.L_ANKLE) - f.xy[L.L_ANKLE * 2 + 1] * scale;

    const { ctx, figH, cssW, cssH } = o;
    const hair = Math.max(1, figH * 0.005);

    ctx.strokeStyle = CHALK;
    ctx.fillStyle = CHALK;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // --- 1. the arm at impact, as a reference --------------------------------
    const arm = SWEEP.impactArm;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = hair;
    ctx.beginPath();
    ctx.moveTo(arm[0] * scale + tx, arm[1] * scale + ty);
    ctx.quadraticCurveTo(
      arm[2] * scale + tx,
      arm[3] * scale + ty,
      arm[4] * scale + tx,
      arm[5] * scale + ty,
    );
    ctx.stroke();

    // --- 2. the live strike arc ---------------------------------------------
    const wx = o.x(L.L_WRIST);
    const wy = o.y(L.L_WRIST);
    ctx.setLineDash([figH * 0.02, figH * 0.02]);
    ctx.lineDashOffset = -u * figH * 1.2;
    ctx.lineWidth = Math.max(1, figH * 0.007);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(o.x(L.L_SHOULDER), o.y(L.L_SHOULDER));
    ctx.quadraticCurveTo(o.x(L.L_ELBOW), o.y(L.L_ELBOW), wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);

    // --- 3. the reach ring, sized by the measurement ------------------------
    const swing = SWEEP.hi - SWEEP.lo;
    const k = swing > 0 ? clamp01((liveReach - SWEEP.lo) / swing) : 0;
    ctx.globalAlpha = 0.14 + k * 0.36;
    ctx.lineWidth = Math.max(1, figH * 0.008);
    ctx.beginPath();
    ctx.arc(wx, wy, figH * (0.03 + k * 0.05), 0, TAU);
    ctx.stroke();

    // The one number on the figure. Flipped to the far side of the hand when it
    // would otherwise run off the canvas, which it does at narrow widths: the
    // lead hand is on the viewer's right and the fit leaves only a few percent
    // of margin there.
    ctx.font = `500 ${Math.max(9, figH * 0.032)}px var(--font-plex-mono), ui-monospace, monospace`;
    const label = `REACH ${liveReach.toFixed(2)} FIG`;
    const gap = figH * 0.08;
    const fits = wx + gap + ctx.measureText(label).width < cssW - figH * 0.02;
    ctx.textAlign = fits ? "left" : "right";
    ctx.globalAlpha = 0.72;
    ctx.fillText(label, fits ? wx + gap : wx - gap, wy);

    // --- 4. the timeline ----------------------------------------------------
    // Geometry lifted from the Fitness reading's tempo trace in readings.ts, so
    // the two instruments on this site sit at the same height and read as one
    // vocabulary rather than two.
    const w = Math.min(cssW * 0.72, figH * 1.5);
    const x0 = (cssW - w) / 2;
    const y0 = cssH * 0.9;
    const h = figH * 0.14;
    const atMs = (ms: number) => x0 + (ms / SWEEP.spanMs) * w;

    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + w, y0);
    // A 100 ms grid, hanging below the rule. Grid, not claims, so it carries no
    // numbers of its own.
    for (let ms = 100; ms < SWEEP.spanMs; ms += 100) {
      const x = atMs(ms);
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 + figH * 0.014);
    }
    ctx.stroke();

    // The three measured marks, longer, below the rule and named underneath.
    // The names are names; the milliseconds they stand at are in the readout.
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = hair;
    ctx.beginPath();
    for (const ms of [0, SWEEP.impactMs, SWEEP.spanMs]) {
      const x = atMs(ms);
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 + figH * 0.038);
    }
    ctx.stroke();

    ctx.font = `500 ${Math.max(8, figH * 0.028)}px var(--font-plex-mono), ui-monospace, monospace`;
    ctx.globalAlpha = 0.5;
    const labelY = y0 + figH * 0.085;
    ctx.textAlign = "left";
    ctx.fillText("GUARD", x0, labelY);
    ctx.textAlign = "center";
    ctx.fillText("IMPACT", atMs(SWEEP.impactMs), labelY);
    ctx.textAlign = "right";
    ctx.fillText("RECOVER", x0 + w, labelY);

    // The reach curve, above the rule, drawn only as far as the reader has
    // taken it. An untraced right hand side is the scrub made visible: the
    // instrument has seen exactly as much of the punch as they have.
    const norm = (v: number) => (swing > 0 ? (v - SWEEP.lo) / swing : 0);
    const last = Math.min(SWEEP_SAMPLES - 1, Math.floor(u * SWEEP_SAMPLES));
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1, figH * 0.006);
    ctx.beginPath();
    ctx.moveTo(atMs(0), y0 - norm(SWEEP.reach[0]) * h);
    for (let i = 1; i <= last; i++) {
      ctx.lineTo(atMs((i / SWEEP_SAMPLES) * SWEEP.spanMs), y0 - norm(SWEEP.reach[i]) * h);
    }
    // Ends on the live sample rather than on the last grid point, so the tip of
    // the curve is under the playhead instead of up to 4 ms behind it.
    const headX = atMs(u * SWEEP.spanMs);
    const headY = y0 - norm(liveReach) * h;
    ctx.lineTo(headX, headY);
    ctx.stroke();

    // --- 5. the playhead ----------------------------------------------------
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = Math.max(1, figH * 0.006);
    ctx.beginPath();
    ctx.moveTo(headX, y0 - h - figH * 0.03);
    ctx.lineTo(headX, y0 + figH * 0.038);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(headX, headY, Math.max(1.4, figH * 0.011), 0, TAU);
    ctx.fill();

    ctx.globalAlpha = 1;
  };

  // Reused every frame, for the reason ticker.ts reuses its Tick: the glue reads
  // it and lets go immediately. Built on the first frame, because it cannot
  // exist before there is a Frame to put in it.
  let result: DriveResult | null = null;

  return (tick, api) => {
    // Derived rather than typed, so a retimed keyframe cannot leave this
    // scrubbing past the end of the punch.
    const loop = api.segments.jab.span * PLAYBACK_SLOWDOWN;

    if (api.pointer && !api.coarse) {
      // Pointer x across the figure's box is the punch. Direct manipulation
      // beats the button while the hand is actually on it, and the play clock is
      // dragged along underneath so releasing into the loop resumes here.
      u = clamp01(api.pointer.x);
      lastChosenU = u;
      playOffset = api.playTime - u * loop;
    } else if (api.pressed) {
      // The keyboard and touch path. `playTime` accumulates at the eased play
      // weight, so the loop accelerates in and decelerates out with everything
      // else on the page rather than starting at full speed.
      u = wrap01((api.playTime - playOffset) / loop);
      lastChosenU = u;
    } else if (api.coarse) {
      // No pointer to scrub with, so the row's own travel through the viewport
      // scrubs it. The reader reads past the section and the punch plays out
      // under their thumb, at whatever speed they are reading.
      u = tick.progress;
      lastChosenU = u;
    } else {
      // Pointer gone. Ease back to guard on the play weight rather than cutting.
      u = lastChosenU * api.play;
    }

    const frame = api.sampleSegment("jab", u);
    drawn = frame;
    liveReach = reachOf(frame);

    const scrubMs = Math.round(u * SWEEP.spanMs);
    const reach2 = Math.round(liveReach * 100);
    const changed = scrubMs !== shownMs || reach2 !== shownReach;
    if (changed) {
      shownMs = scrubMs;
      shownReach = reach2;
      text = line(scrubMs, liveReach);
    }

    if (result === null) result = { frame, overlay, readout: text };
    result.frame = frame;
    // Undefined leaves the last printed line alone, which is what an instrument
    // with nothing new to report should do.
    result.readout = changed ? text : undefined;
    return result;
  };
}

export function MmaVignette() {
  // A lazy useState initializer rather than a ref: this is identity, not per
  // frame state. It runs once, it never changes, and the glue copies it into a
  // ref of its own. Reading a ref during render is also what React 19's
  // react-hooks/refs rule exists to stop.
  const [drive] = useState(createMmaDrive);

  return (
    <VignetteCanvas
      drive={drive}
      // Not a touch fallback bolted on afterwards. Scrubbing is a pointer
      // gesture, and a reader on a keyboard has no pointer, so the button is the
      // path by which they get the movement at all. Its label stays constant
      // across states: a toggle carries its state in aria-pressed, and renaming
      // it on press is how a screen reader announces the wrong thing.
      control={{ label: "Play the jab" }}
      initialReadout={GUARD_READOUT}
    />
  );
}
