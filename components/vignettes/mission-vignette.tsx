"use client";

import { useState } from "react";

import type { OverlayApi } from "@/lib/pose/renderer";
import { L, dist, type Frame } from "@/lib/pose/skeleton";

import { VignetteCanvas, type Drive, type DriveResult } from "./vignette-canvas";

/**
 * Mission: the chain a wearable does not see.
 *
 * The section says most of what the body does goes unrecorded. This runs that
 * sentence as an experiment instead of asserting it. The reader's scroll drives
 * a body through settle, squat, press and lunge, and a two column ledger under
 * the figure keeps both books at once: what a wrist tracker would have written
 * down about that chain, and what the body actually did.
 *
 * The first column is STEPS, and it is 0. That number is not typed here. It
 * comes out of a real foot strike detector running on the same frames the
 * canvas draws: the stance foot as the ground plane, swing clearance measured
 * against it, vertical velocity, and a strike counted where a descent stops
 * back at the floor. The chain contains four movements and not one of them
 * takes a foot off the floor, so the detector finds nothing, and the emptiness
 * of the left column is measured rather than claimed. Wire a segment with a
 * real step into the scrub and the same code counts it.
 *
 * The second column is total joint excursion in degrees, summed off the drawn
 * frames at eight joints. It is the same body, over the same seconds, read by
 * something that is looking at the whole chain rather than at the wrist. It
 * sits at 0 through the opening settle, which is not a bug: the settle rolls
 * the shoulder line and floats the pelvis without bending a single limb, so
 * there is nothing at a hip, knee, shoulder or elbow to add up. Swept offline,
 * the whole 4.4 second settle is worth about a fifth of one degree. The squat
 * is where the second column starts running away from the first.
 *
 * Rules this file keeps, and why:
 *
 *   - Chalk only, mode "idle". Nothing here is being measured on the reader.
 *   - Every number printed is measured off the rendered rig, in this file, this
 *     scroll. Both are countable, so both are allowed to be mono.
 *   - Zero React state per frame, and near zero allocation per frame: the
 *     ledger lives in a closure, the result object is reused, and the readout
 *     string is only rebuilt when a printed digit actually changes.
 *   - Scroll is the only input. No hover path, no pointer, no button. The
 *     figure moves exactly as far as the reader moves it and stops dead when
 *     they stop, which is what makes the ledger theirs rather than a playback.
 */

/** Same chalk the renderer and readings.ts use. This file adds no colour. */
const CHALK = "#F2F4F5";

const DEG = 180 / Math.PI;
const TAU = Math.PI * 2;

/**
 * The share of the box's travel through the viewport that actually drives the
 * chain. The ticker's progress is 0 when the box's top edge touches the bottom
 * of the viewport and 1 when its bottom edge leaves the top, so the outer fifth
 * at each end is time the reader spends looking at the section above or below
 * this one. Mapping the chain across all of it would spend the squat off screen
 * and finish the lunge before the figure is fully in view.
 */
const SCRUB_IN = 0.15;
const SCRUB_OUT = 0.85;

/**
 * A gap in tick time is the only signal a vignette gets that it went off
 * screen: the ticker calls a subscriber only while its element intersects, and
 * `tick.t` is real elapsed time regardless. Longer than any hiccup a dropped
 * frame or a parked tab can produce, short enough that scrolling the section
 * away and coming back reads as a new attempt. A fresh scroll gets a fresh
 * ledger, because the ledger is a record of what this reader has moved the body
 * through, not a total for the page.
 */
const SESSION_GAP_SECONDS = 0.4;

/**
 * Scrubbing is not playback: a flick of the wheel can move the figure through a
 * second of the chain between two rendered frames, and excursion measured only
 * at the endpoints of that jump misses everything that reversed inside it. So a
 * jump longer than one substep is walked in pieces, each one measured. Every
 * sample writes into the glue's single scratch Frame and the last one written
 * is the one drawn, which is exactly the order this loop runs in.
 *
 * The common case, a reader scrolling normally at display rate, is a step far
 * below the threshold and costs one sample, the same as no substepping at all.
 */
const SUBSTEP_SECONDS = 0.06;
const MAX_SUBSTEPS = 8;

/** Below this a projected limb has almost no length and its angle is noise. */
const MIN_SEGMENT = 1e-4;

/**
 * A foot has to clear the ground by this much, as a fraction of the figure's
 * own torso, before the detector will consider its next landing a step.
 *
 * Deliberately generous. Shoulder to hip on this rig is 0.29 of the frame, call
 * it half a metre on a person, so 0.1 of it is around 5 cm: the low end of what
 * a real step lifts a foot. A tight threshold would make STEPS 0 an artifact of
 * the threshold. This one leaves the chain a wide open door and it still does
 * not walk through it: swept at 20k samples, the highest either ankle gets over
 * the other across the whole chain is 0.031 of a torso, a third of the bar, and
 * that peak is the lunge shifting weight sideways rather than anything leaving
 * the floor.
 */
const LIFT_CLEARANCE = 0.1;

/** How near the ground a descent has to stop before it counts as a landing. */
const LAND_BAND = 0.04;

/** Height change below this per sample is a still foot, not a slow descent. */
const STILL_EPS = 0.0005;

/** Contacts kept for the ground ticks. A ring, so a long scrub cannot grow it. */
const MAX_CONTACTS = 12;

/**
 * The eight joints the ledger watches, as [vertex, a, b] landmark triples, and
 * the reason each one is a triple: an angle needs two limbs. Shoulders and hips
 * are measured against the trunk rather than against vertical, so leaning the
 * whole figure does not read as the arms and legs having moved.
 */
const JOINTS: ReadonlyArray<readonly [number, number, number]> = [
  [L.L_SHOULDER, L.L_HIP, L.L_ELBOW],
  [L.R_SHOULDER, L.R_HIP, L.R_ELBOW],
  [L.L_ELBOW, L.L_SHOULDER, L.L_WRIST],
  [L.R_ELBOW, L.R_SHOULDER, L.R_WRIST],
  [L.L_HIP, L.L_SHOULDER, L.L_KNEE],
  [L.R_HIP, L.R_SHOULDER, L.R_KNEE],
  [L.L_KNEE, L.L_HIP, L.L_ANKLE],
  [L.R_KNEE, L.R_HIP, L.R_ANKLE],
];

/**
 * Signed angle at `v` between the limbs running to `a` and to `b`, in radians.
 *
 * Signed rather than the unsigned form, because a near straight knee sits at the
 * edge of the range and wobbles across it. Signed with a wrapped delta reads
 * that wobble as the two degrees it is; unsigned would too, but signed also
 * survives a joint passing through straight and coming out the other side,
 * which the lunge's trail leg does. NaN when a limb has projected to nothing,
 * so the caller can hold the previous reading instead of accumulating garbage.
 */
function jointAngle(f: Frame, v: number, a: number, b: number): number {
  const ax = f.xy[a * 2] - f.xy[v * 2];
  const ay = f.xy[a * 2 + 1] - f.xy[v * 2 + 1];
  const bx = f.xy[b * 2] - f.xy[v * 2];
  const by = f.xy[b * 2 + 1] - f.xy[v * 2 + 1];
  if (Math.hypot(ax, ay) < MIN_SEGMENT || Math.hypot(bx, by) < MIN_SEGMENT) return NaN;
  return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
}

/** Shortest way round from one angle to another, so a wrap is not a 360 jump. */
function angleDelta(from: number, to: number): number {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return d;
}

type Foot = {
  ankle: number;
  /** Previous height above the stance foot, in torso units. Never negative. */
  h: number;
  descending: boolean;
  /** True once the foot has cleared the ground since the last strike. */
  armed: boolean;
  seen: boolean;
};

const makeFoot = (ankle: number): Foot => ({
  ankle,
  h: 0,
  descending: false,
  armed: false,
  seen: false,
});

/**
 * The instrument. Reads frames, writes two numbers, invents neither.
 *
 * Note what it does NOT get handed: the pose, the keyframes, the segment it is
 * inside, or the scroll position. It sees the same 33 landmarks the canvas
 * draws and nothing else, which is the only arrangement in which the printed
 * numbers are a measurement of the figure rather than a restatement of the
 * animation that produced it.
 */
function createLedger() {
  const prev = new Float64Array(JOINTS.length);
  const havePrev = new Uint8Array(JOINTS.length);
  const feet: Foot[] = [makeFoot(L.L_ANKLE), makeFoot(L.R_ANKLE)];
  /** Contact x positions in normalized frame space. Ring, oldest overwritten. */
  const contactX = new Float64Array(MAX_CONTACTS);

  const ledger = {
    degrees: 0,
    steps: 0,
    contacts: 0,
    contactX,

    reset() {
      ledger.degrees = 0;
      ledger.steps = 0;
      ledger.contacts = 0;
      havePrev.fill(0);
      for (const foot of feet) {
        foot.seen = false;
        foot.armed = false;
        foot.descending = false;
      }
    },

    /** One rendered sample in. Call it for every frame that reaches the canvas. */
    observe(f: Frame) {
      // Scale everything against the figure's own torso rather than against the
      // frame, so a threshold means the same thing whatever the fit transform
      // is doing. Shoulder to hip is the one span on this rig that no
      // foreshortening touches.
      const torso = dist(f, L.L_SHOULDER, L.L_HIP);
      if (torso < MIN_SEGMENT) return;

      for (let i = 0; i < JOINTS.length; i++) {
        const [v, a, b] = JOINTS[i];
        const angle = jointAngle(f, v, a, b);
        if (Number.isNaN(angle)) continue;
        if (havePrev[i]) ledger.degrees += Math.abs(angleDelta(prev[i], angle)) * DEG;
        prev[i] = angle;
        havePrev[i] = 1;
      }

      // The ground plane, per sample, is the lower of the two ankles: whichever
      // foot is nearer the bottom of the frame is the one standing on the
      // floor. Same definition the renderer uses to place its ground line, and
      // it has to be this rather than the lowest point either foot has ever
      // reached, because this rig translates the whole body vertically. The
      // lunge's weight shift drops the pelvis with the legs unchanged and sinks
      // both feet 0.12 of a torso below where they were standing a second
      // earlier. Against a fixed plane that reads as a 6 cm foot lift and the
      // detector counts a phantom step for a body that never left the floor.
      // Against the stance foot it reads as what it is, a body going down.
      // A step is one foot leaving the floor while the other holds it, which is
      // the definition below and the one this chain never satisfies.
      const floor = Math.max(f.xy[L.L_ANKLE * 2 + 1], f.xy[L.R_ANKLE * 2 + 1]);

      for (const foot of feet) {
        // y grows downward, so subtracting from the floor gives height.
        const h = (floor - f.xy[foot.ankle * 2 + 1]) / torso;
        if (!foot.seen) {
          foot.seen = true;
          foot.h = h;
          continue;
        }

        if (h > LIFT_CLEARANCE) foot.armed = true;

        // A strike is where a descent stops: the zero crossing of vertical
        // velocity, the event a step counter is actually looking for. Requiring
        // the foot to have cleared the floor first is what separates a step
        // from a squat, and it is the clause this whole chain fails.
        const descending = h - foot.h < -STILL_EPS;
        if (foot.armed && foot.descending && !descending && h < LAND_BAND) {
          ledger.steps++;
          contactX[ledger.contacts % MAX_CONTACTS] = f.xy[foot.ankle * 2];
          ledger.contacts++;
          foot.armed = false;
        }
        foot.descending = descending;
        foot.h = h;
      }
    },
  };

  return ledger;
}

/** Smoothstep, so the chain settles into both ends instead of clipping. */
const smooth = (u: number) => u * u * (3 - 2 * u);

const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);

/** True before a frame has landed, and true of the rig at that moment. */
const FRESH_READOUT = "STEPS 0 · JOINTS MOVED 0 DEG";

/**
 * One drive, one ledger, one mount. Built per component rather than at module
 * scope: module scope would hand the same counters to a second mount and to
 * React's development double mount, and a ledger that outlives its own canvas
 * is counting frames it never drew.
 */
function createMissionDrive(): Drive {
  const ledger = createLedger();

  let poseTime = 0;
  let havePoseTime = false;
  let lastTick = -Infinity;

  // Only rebuilt when a printed digit changes. At 120 Hz a fresh string per
  // frame is a few hundred throwaway allocations a second to feed a text node
  // that is repainted four times a second.
  let text = FRESH_READOUT;
  let shownSteps = -1;
  let shownDegrees = -1;

  /** The frame currently on the canvas, for the overlay's coordinate recovery. */
  let drawn: Frame | null = null;

  /**
   * One faint tick on the ground line per detected contact, and nothing else.
   *
   * There is nothing to draw, which is the point of the section, so the entire
   * cost of this in practice is the length check. It is real code rather than a
   * comment because a mark that cannot appear is not evidence of anything, and
   * because the day a stepping segment joins the scrub it should already work.
   *
   * The contacts are recorded in the frame's normalized space, so they have to
   * be pushed back through the renderer's fit transform to be drawn. The
   * transform is not exported, but it is recoverable exactly: the overlay is
   * handed `x(i)` and `y(i)` for the frame it just drew, the mapping is a single
   * scale plus an offset, and shoulder to ankle is the tallest and most
   * numerically stable pair on the figure to read it off.
   */
  const overlay = (o: OverlayApi) => {
    const f = drawn;
    if (!f || ledger.contacts === 0) return;

    const spanN = f.xy[L.L_ANKLE * 2 + 1] - f.xy[L.L_SHOULDER * 2 + 1];
    if (Math.abs(spanN) < MIN_SEGMENT) return;
    const scale = (o.y(L.L_ANKLE) - o.y(L.L_SHOULDER)) / spanN;
    const tx = o.x(L.L_ANKLE) - f.xy[L.L_ANKLE * 2] * scale;

    // The renderer's own ground line, derived the same way it derives it, so a
    // tick sits on the line rather than near it.
    const groundY = Math.max(
      o.y(L.L_FOOT),
      o.y(L.R_FOOT),
      o.y(L.L_ANKLE),
      o.y(L.R_ANKLE),
    );
    const half = o.figH * 0.018;

    const { ctx } = o;
    ctx.strokeStyle = CHALK;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = Math.max(1, o.figH * 0.005);
    ctx.beginPath();
    const n = Math.min(ledger.contacts, MAX_CONTACTS);
    for (let i = 0; i < n; i++) {
      const x = ledger.contactX[i] * scale + tx;
      ctx.moveTo(x, groundY - half);
      ctx.lineTo(x, groundY + half);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  // Reused every frame, for the reason ticker.ts reuses its Tick: the glue
  // reads it and lets go immediately. Built on the first frame, because it
  // cannot exist before there is a Frame to put in it.
  let result: DriveResult | null = null;

  return (tick, api) => {
    // Start of the first segment to the end of the lunge, derived rather than
    // typed, so a retimed keyframe cannot leave this scrubbing past the end.
    const start = api.segments.breathe.start;
    const end = api.segments.lunge.start + api.segments.lunge.span;

    // Absolute, because tick time also restarts at zero if the ticker tears
    // down and comes back, and that is a gap too.
    if (Math.abs(tick.t - lastTick) > SESSION_GAP_SECONDS) {
      ledger.reset();
      havePoseTime = false;
    }
    lastTick = tick.t;

    const u = smooth(clamp01((tick.progress - SCRUB_IN) / (SCRUB_OUT - SCRUB_IN)));
    const target = start + u * (end - start);

    // Walk from where the body was to where the scroll has just put it,
    // measuring every step of the walk. The first frame of a session has no
    // interval to walk and no previous angles to difference against, so it
    // costs one sample and only establishes where the body is.
    const from = havePoseTime ? poseTime : target;
    const span = target - from;
    const samples = Math.min(
      MAX_SUBSTEPS,
      Math.max(1, Math.ceil(Math.abs(span) / SUBSTEP_SECONDS)),
    );

    // The last sample lands on `target` itself rather than on the sum of
    // `samples` fractions of it, so the drawn pose is the scroll position and
    // not a rounding of it.
    let frame = api.sampleAt(samples === 1 ? target : from + span / samples);
    ledger.observe(frame);
    for (let i = 2; i <= samples; i++) {
      frame = api.sampleAt(i === samples ? target : from + (span * i) / samples);
      ledger.observe(frame);
    }

    havePoseTime = true;
    poseTime = target;
    drawn = frame;

    const degrees = Math.round(ledger.degrees);
    const changed = degrees !== shownDegrees || ledger.steps !== shownSteps;
    if (changed) {
      shownDegrees = degrees;
      shownSteps = ledger.steps;
      text = `STEPS ${ledger.steps} · JOINTS MOVED ${degrees} DEG`;
    }

    if (result === null) result = { frame, overlay, readout: text };
    result.frame = frame;
    // Undefined leaves the last printed line alone, which is what a ledger with
    // nothing new to record should do.
    result.readout = changed ? text : undefined;
    return result;
  };
}

export function MissionVignette() {
  // A lazy useState initializer rather than a ref, because this is identity and
  // not per frame state: it runs once, it never changes, and the glue copies it
  // into a ref of its own. A drive whose identity changed mid scroll would be a
  // fresh ledger appearing mid scroll.
  const [drive] = useState(createMissionDrive);

  return <VignetteCanvas drive={drive} initialReadout={FRESH_READOUT} />;
}
