"use client";

import { useMemo } from "react";

import { createAutonomousPlayer } from "@/lib/pose/autonomous";
import { NEUTRAL } from "@/lib/pose/autonomous-keyframes";
import type { OverlayApi } from "@/lib/pose/renderer";
import { solve, type Pose } from "@/lib/pose/rig";
import { L, createFrame } from "@/lib/pose/skeleton";

import { VignetteCanvas, type Drive, type DriveResult } from "./vignette-canvas";

/**
 * Health: the lunge, and the asymmetry hiding in it.
 *
 * The row asks whether a camera can tell a body that is recovering from a body
 * that is breaking down. This is the argument made touchable: the reader injects
 * a compensation into a looping lunge and watches an instrument separate before
 * their eye does. The gap between what the body shows and what the trace shows
 * IS the claim. If the injection were obvious there would be nothing to prove.
 *
 * Three things hold the claim up, and all three are load bearing:
 *
 *   1. The perturbation happens in POSE SPACE, before solve(). Sixteen joint
 *      angles go in, 33 landmarks come out with limb lengths constant by
 *      construction, so a compensation cannot accidentally be a stretched femur.
 *   2. The number printed in the readout is measured back OUT of the same Frame
 *      the renderer draws. Nothing here prints the constant it injected. Print
 *      the injected value and the instrument is decoration with a fixed answer.
 *   3. The compensation is a scaling of the left leg's EXCURSION, so it is
 *      exactly zero while the figure stands at neutral. Press the button with
 *      the loop parked and the delta stays at 0.0%: posture hides it, work
 *      exposes it. That is the honest version of what the row claims, and it
 *      falls out of the maths rather than being staged.
 */

/* -------------------------------------------------------------- the injection */

/**
 * How far the left leg's excursion is pulled back toward NEUTRAL at full
 * compensation. Applied to lThigh, lShin AND lLegScale together, because those
 * three are one movement: the angles are how far the joint travelled, the leg
 * scale is how much of that travel went along the depth axis (see the rig's note
 * on leg foreshortening). Pull only the angles and the left leg keeps its
 * sagittal travel, which is not a shallower lunge, it is the same lunge drawn
 * slightly straighter.
 *
 * On the size. The brief carried ~8%, and 8% measures WORSE than clean: the
 * authored lunge already sits at a 0.93% left/right divergence, and 8% pulls the
 * left leg's drop up through the right leg's, past symmetry, to 0.47%. The
 * instrument would read a smaller number for a compensated body, which is the
 * one failure this vignette cannot survive. 30% clears the crossing and lands
 * at 4.15% peak, a 4.5x rise on clean, while the largest landmark displacement
 * against the clean figure is 2.67% of figure height, about 7 px in this box.
 * The trace moves further than the body does, which is the entire point.
 *
 * Both numbers are swept off the real rig, not guessed. Re-derive them by
 * solving the lunge segment at both states and comparing, the same way the
 * measurement below does.
 */
const PULL = 0.3;

/** Trunk roll added at full compensation, degrees. About one degree of list. */
const ROLL_DEG = 1.2;

/**
 * Weight drift, in normalized x, away from the compensating side. The lunge
 * travels toward +x (anatomical left sits at higher x), so a body protecting
 * that leg keeps its mass back toward the trail leg. Deliberately invisible on
 * its own: the renderer's fit transform re-centres the figure, so this reads as
 * a bias in where the pelvis sits between the feet rather than as a slide.
 */
const DRIFT_X = -0.008;

/**
 * Time constant for the compensation ease. 1 - exp(-t/tau) is ~95% closed at
 * three tau, so 0.13 s gives the ~400 ms onset the brief asked for. Eased rather
 * than switched because a body does not acquire a limp on a single frame, and
 * because the trace should be seen to diverge rather than found already apart.
 */
const COMP_TAU = 0.13;

/* ------------------------------------------------------------- the instrument */

/**
 * The measurement: each side's vertical drop from hip to ankle, taken off the
 * rendered Frame.
 *
 * Why this proxy. The lunge keyframes were solved so that both ankles stay on
 * the floor while the pelvis drops (see the solve notes in
 * autonomous-keyframes.ts), which makes the two vertical drops agree to within
 * 0.93% across the entire clean cycle even though the two legs are doing
 * completely different jobs. That near zero is a consequence of the authored
 * geometry, not an assertion, and it is what makes a few percent of divergence
 * legible instead of lost in the movement's own asymmetry.
 *
 * Why hip to ankle and not pelvis to ankle. Measured from the same-side hip the
 * quantity depends only on that leg's angles and scale: root position, trunk
 * lean and pelvic roll all move hip and ankle together and cancel exactly. Hang
 * it off the pelvis midpoint instead and the clean lunge's authored 3.5 degrees
 * of roll walks straight into the baseline. The instrument should see the leg.
 *
 * Straight line hip to ankle distance was the other candidate and is much worse:
 * the trail leg reaches sideways, so the clean baseline starts at 4.3%.
 */
const SAMPLE_HZ = 30;
const WINDOW_SECONDS = 6;
const CAPACITY = SAMPLE_HZ * WINDOW_SECONDS;
const SAMPLE_INTERVAL = 1 / SAMPLE_HZ;

/**
 * Cadence for the ring buffer scan and for the readout string. 4 Hz, matching
 * the glue's own readout paint: a digit changing at frame rate is unreadable
 * noise, and a 180 sample scan at display rate would be work done 30 times for
 * every time the result is looked at.
 */
const SCAN_INTERVAL = 0.25;

/**
 * Floor on the trace's vertical range, in normalized units. The axis is
 * auto ranged to whatever is in the buffer so the split is always legible, and
 * without a floor a parked figure's flat buffer would magnify float noise into
 * a full height scribble. 0.018 is about 4% of a standing leg.
 */
const MIN_RANGE = 0.018;

/** How fast the auto ranged axis chases the buffer. Slow, so it does not swim. */
const AXIS_TAU = 0.4;

/** Lunge cycles across the box's own travel through the viewport, on touch. */
const SCRUB_CYCLES = 2;

/** Seconds for the instrument to fade in, just behind the figure's 1.2 s intro. */
const MARK_IN = 1.4;

const CHALK = "#F2F4F5";

/** The still, honest value: at rest both legs are neutral and agree exactly. */
const IDLE_READOUT = "L/R DELTA 0.0%";

/**
 * Copy a pose field by field into a scratch this vignette owns.
 *
 * Not a convenience. `poseAt` can hand back a KEYFRAME object itself rather than
 * a fresh interpolation, and the keyframes are module level constants shared by
 * every vignette on the page. Perturbing one in place would corrupt the loop for
 * all four of them, permanently, and only on the rare frame that hits that path.
 * Object spread would allocate per frame; Object.assign would leave the optional
 * scales stale when the source pose omits them. So: explicit, allocation free,
 * and every optional defaulted.
 */
function copyPose(src: Pose, dst: Pose): void {
  dst.rootX = src.rootX;
  dst.rootY = src.rootY;
  dst.lean = src.lean;
  dst.roll = src.roll;
  dst.headTilt = src.headTilt;
  dst.lUpper = src.lUpper;
  dst.lFore = src.lFore;
  dst.rUpper = src.rUpper;
  dst.rFore = src.rFore;
  dst.lThigh = src.lThigh;
  dst.lShin = src.lShin;
  dst.rThigh = src.rThigh;
  dst.rShin = src.rShin;
  dst.lFoot = src.lFoot;
  dst.rFoot = src.rFoot;
  dst.lArmScale = src.lArmScale ?? 1;
  dst.rArmScale = src.rArmScale ?? 1;
  dst.lLegScale = src.lLegScale ?? 1;
  dst.rLegScale = src.rLegScale ?? 1;
  dst.zBase = src.zBase ?? 0;
  // Shared by reference on purpose: solve() only reads it, and nothing here
  // writes into a z map.
  dst.z = src.z;
}

/**
 * All of this vignette's state, closed over rather than held in React.
 *
 * One instance per mount, built in a useMemo, so a second Health vignette on a
 * page would get its own buffer instead of quietly sharing one. Nothing below
 * allocates per frame: the player's pose object is the single unavoidable one
 * and it is the existing API's, not this file's.
 */
function createHealthDrive(): Drive {
  const player = createAutonomousPlayer();
  const frame = createFrame();
  const pose: Pose = { ...NEUTRAL };

  // Ring buffers of the two drops, in normalized units, sampled on wall time.
  const lBuf = new Float32Array(CAPACITY);
  const rBuf = new Float32Array(CAPACITY);
  /** Both traces, paired once. Building this pair inside the draw would be an
   *  array allocated at display rate, which is the whole thing the shared ticker
   *  was written to stop doing. */
  const TRACES = [lBuf, rBuf];
  let head = 0;
  let filled = 0;
  let sampleAcc = 0;

  let comp = 0; // eased 0..1 compensation weight
  let age = 0; // seconds since mount, for the instrument's fade in
  let scanAcc = SCAN_INTERVAL; // scan on the first frame that has data

  // Scanned at 4 Hz, drawn every frame.
  let peakPct = 0;
  let axisLo = 0;
  let axisHi = 0;
  let axisInit = false;

  /**
   * Pointer capability, sampled at 4 Hz rather than per frame.
   *
   * Read live off the MediaQueryList, which cannot go stale, instead of a change
   * listener: the Drive contract has no teardown hook, so a listener registered
   * here would be a leak. Not read per frame because `matches` is an engine side
   * evaluation and this module's entire ticker is arranged so that nothing in
   * the write phase can force style or layout work.
   */
  const fineMq =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(hover: hover) and (pointer: fine)")
      : null;
  let fine = fineMq ? fineMq.matches : true;

  function push(dl: number, dr: number) {
    lBuf[head] = dl;
    rBuf[head] = dr;
    head = (head + 1) % CAPACITY;
    if (filled < CAPACITY) filled++;
  }

  /** Peak left/right divergence and the value range, in one pass over the ring. */
  function scan() {
    let peak = 0;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < filled; i++) {
      const idx = (head - filled + i + CAPACITY) % CAPACITY;
      const a = lBuf[idx];
      const b = rBuf[idx];
      if (a < lo) lo = a;
      if (a > hi) hi = a;
      if (b < lo) lo = b;
      if (b > hi) hi = b;
      const mean = (a + b) * 0.5;
      if (mean > 1e-6) {
        const d = Math.abs(a - b) / mean;
        if (d > peak) peak = d;
      }
    }
    peakPct = peak * 100;
    if (!isFinite(lo)) return;
    axisLo = lo;
    axisHi = hi;
    axisInit = true;
  }

  // Eased copies of the axis, so the trace does not swim when the range steps.
  let drawLo = 0;
  let drawHi = 0;
  let drawInit = false;

  // The band's geometry, recomputed at the top of each draw and read by the two
  // mapping functions below. They live out here rather than inside the overlay
  // so that a draw at display rate allocates no closures, which is the same
  // reason the ticker keeps one Tick and the renderer keeps one scratch tuple.
  let bandX = 0;
  let bandW = 0;
  let bandY = 0;
  let bandH = 0;
  let bandLo = 0;
  let bandSpan = 1;

  /** Value to pixels. Larger drop means a taller stance, so it plots high and
   *  the lunge reads as the trace going down with the body. */
  const plotY = (v: number) => bandY - ((v - bandLo) / bandSpan) * bandH;
  /** Sample index, oldest first, to pixels. The newest sample owns the right
   *  edge, so the trace fills in from the left and then scrolls. */
  const plotX = (i: number) => bandX + bandW * (1 - (filled - 1 - i) / (CAPACITY - 1));

  /**
   * The trace. Chalk hairlines, no numbers.
   *
   * Deliberately no figures drawn on the canvas: the readout repaints at 4 Hz
   * and the canvas at display rate, so a number in both places would visibly
   * disagree with itself. The canvas carries marks, the DOM carries the value,
   * and the value is the one a reader can select and check.
   */
  const overlay = (api: OverlayApi) => {
    if (filled < 2 || !drawInit) return;
    const { ctx, figH, cssW, cssH } = api;

    const fade = Math.min(1, age / MARK_IN);
    if (fade <= 0) return;

    // A band across the bottom, the treatment readings.ts already uses for its
    // tempo trace. It crosses the shins, which is correct: an instrument laid
    // over the body reads as measurement OF the body, and at a hairline weight
    // against the figure's full strength line there is no ambiguity about which
    // is which.
    const w = Math.min(cssW * 0.74, figH * 1.5);
    const x0 = (cssW - w) / 2;
    const yBase = cssH * 0.925;
    const h = figH * 0.2;

    bandX = x0;
    bandW = w;
    bandY = yBase;
    bandH = h;
    bandSpan = Math.max(drawHi - drawLo, MIN_RANGE);
    bandLo = (drawHi + drawLo) * 0.5 - bandSpan * 0.5;

    // Baseline, so the traces have something to be measured against.
    ctx.strokeStyle = CHALK;
    ctx.globalAlpha = 0.12 * fade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, yBase);
    ctx.lineTo(x0 + w, yBase);
    ctx.stroke();

    ctx.lineWidth = Math.max(1, figH * 0.006);
    ctx.globalAlpha = 0.62 * fade;
    for (const buf of TRACES) {
      ctx.beginPath();
      for (let i = 0; i < filled; i++) {
        const idx = (head - filled + i + CAPACITY) % CAPACITY;
        const x = plotX(i);
        const y = plotY(buf[idx]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // The newest sample, bracketed. When the two traces overlap this is a dot;
    // when they separate it is the gap, drawn as the thing it is.
    const newest = (head - 1 + CAPACITY) % CAPACITY;
    const xN = plotX(filled - 1);
    const yL = plotY(lBuf[newest]);
    const yR = plotY(rBuf[newest]);
    const gap = Math.abs(yL - yR);
    ctx.globalAlpha = (0.2 + Math.min(1, gap / (h * 0.25)) * 0.5) * fade;
    ctx.beginPath();
    ctx.moveTo(xN, yL);
    ctx.lineTo(xN, yR);
    ctx.stroke();

    ctx.font = `500 ${Math.max(9, figH * 0.03)}px var(--font-plex-mono), ui-monospace, monospace`;
    ctx.fillStyle = CHALK;
    ctx.globalAlpha = 0.4 * fade;
    ctx.fillText("L/R DROP", x0, yBase + figH * 0.055);

    // Side letters fade in with the split, so they appear exactly when they
    // start to mean something and never smear on top of each other while the
    // two traces are one line.
    const named = Math.min(1, Math.max(0, gap / (h * 0.12) - 1));
    if (named > 0) {
      ctx.globalAlpha = 0.6 * named * fade;
      ctx.fillText("L", xN + figH * 0.02, yL + figH * 0.011);
      ctx.fillText("R", xN + figH * 0.02, yR + figH * 0.011);
    }
    ctx.globalAlpha = 1;
  };

  // One result object, mutated. Four vignettes allocating one of these per frame
  // at display rate is the per frame garbage the ticker exists to avoid.
  const result: DriveResult = { frame, overlay, readout: IDLE_READOUT };

  return (tick, api) => {
    const dt = tick.dt;
    age += dt;

    /* --------------------------------------------------------------- phase */

    // On a fine pointer the cause is the hover, and the glue's default play
    // target (hovering or pressed) is already exactly right, so it is left
    // alone: leaving decelerates the rep to a stop rather than freezing it.
    //
    // Where there is no hover, a stray pointerenter from a tap must not start
    // driving the loop, so the play weight is pinned to the button and the
    // phase comes from the scroll instead. The button is on every device
    // precisely so the keyboard has a way in.
    if (!fine) api.setPlayTarget(api.pressed ? 1 : 0);

    const span = api.segments.lunge.span;
    const u = fine
      ? api.playTime / span
      : tick.progress * SCRUB_CYCLES + api.playTime / span;

    /* ---------------------------------------------------------- the injection */

    const target = api.pressed ? 1 : 0;
    comp += (target - comp) * (1 - Math.exp(-dt / COMP_TAU));
    if (target === 0 && comp < 0.0005) comp = 0;

    copyPose(player.poseAtSegment("lunge", u), pose);
    if (comp > 0) {
      // Scale the left leg's excursion FROM NEUTRAL, which is why this is
      // silent while the figure stands at neutral: there is no excursion to
      // scale. Angles and leg scale move together, see PULL.
      const pull = comp * PULL;
      pose.lThigh += (NEUTRAL.lThigh - pose.lThigh) * pull;
      pose.lShin += (NEUTRAL.lShin - pose.lShin) * pull;
      pose.lLegScale = (pose.lLegScale ?? 1) + (1 - (pose.lLegScale ?? 1)) * pull;
      // The trunk's part. Neither of these two touches the measurement: drop is
      // measured hip to ankle, so roll and root drift cancel out of it exactly.
      // They are what the reader's eye is offered instead of the leg, and the
      // instrument ignoring them is the correct behaviour, not an oversight.
      pose.roll += comp * ROLL_DEG;
      pose.rootX += comp * DRIFT_X;
    }
    solve(pose, frame);

    /* --------------------------------------------------------- the measurement */

    // Straight off the Frame that is about to be drawn. Not off the pose, and
    // not off the constants above: whatever the renderer shows is what gets
    // counted, which is the only version of this that is worth printing.
    const dl = frame.xy[L.L_ANKLE * 2 + 1] - frame.xy[L.L_HIP * 2 + 1];
    const dr = frame.xy[L.R_ANKLE * 2 + 1] - frame.xy[L.R_HIP * 2 + 1];

    if (filled === 0) {
      push(dl, dr);
    } else {
      sampleAcc += dt;
      // Fixed rate, so the window is 6 seconds of wall time on a 60 Hz laptop
      // and on a 120 Hz phone alike. Bounded catch up: the ticker clamps dt to
      // 50 ms, and a frame that long should hold the trace, not fabricate five
      // samples of history it never measured.
      let guard = 4;
      while (sampleAcc >= SAMPLE_INTERVAL && guard-- > 0) {
        sampleAcc -= SAMPLE_INTERVAL;
        push(dl, dr);
      }
      if (sampleAcc > SAMPLE_INTERVAL) sampleAcc = 0;
    }

    scanAcc += dt;
    if (scanAcc >= SCAN_INTERVAL) {
      scanAcc = 0;
      scan();
      if (fineMq) fine = fineMq.matches;
      // toFixed(1) because the honest resolution here is a tenth: the clean
      // cycle sits at 0.9% and full compensation at 4.2%, and a second decimal
      // would be printing the solver's rounding.
      result.readout = `L/R DELTA ${peakPct.toFixed(1)}%`;
    } else {
      // Undefined means "keep what is on screen". The glue paints the slot on
      // its own 250 ms interval and only overwrites on a defined value.
      result.readout = undefined;
    }

    if (!drawInit && axisInit) {
      drawLo = axisLo;
      drawHi = axisHi;
      drawInit = true;
    } else if (drawInit) {
      const k = 1 - Math.exp(-dt / AXIS_TAU);
      drawLo += (axisLo - drawLo) * k;
      drawHi += (axisHi - drawHi) * k;
    }

    return result;
  };
}

export function HealthVignette() {
  // Per mount, not per module: the ring buffer is state, and two of these on one
  // page must not write into the same history.
  const drive = useMemo(() => createHealthDrive(), []);

  return (
    <VignetteCanvas
      drive={drive}
      // One button, one job, and its name never changes: the state it carries
      // lives in aria-pressed. It is also the only way to run the loop without a
      // pointer, which is why it is not conditional on anything.
      control={{ label: "INJECT COMPENSATION" }}
      initialReadout={IDLE_READOUT}
    />
  );
}
