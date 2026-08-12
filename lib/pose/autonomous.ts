import {
  DURATIONS,
  EASES,
  KEYFRAMES,
  LOOP_END_KEYFRAME,
  LOOP_SECONDS,
  SEGMENTS,
  STRIDE_LENGTH,
  STRIDE_LENGTH_TORSOS,
  TIMELINE_SECONDS,
  type SegmentName,
} from "@/lib/pose/autonomous-keyframes";
import { lerpPose, solve, type Pose } from "@/lib/pose/rig";
import { createFrame, type Frame } from "@/lib/pose/skeleton";

export {
  LOOP_SECONDS,
  SEGMENTS,
  STRIDE_LENGTH,
  STRIDE_LENGTH_TORSOS,
  TIMELINE_SECONDS,
  type SegmentName,
};

/**
 * Plays the autonomous keyframe loop into a Frame.
 *
 * On interpolation: the plan for this build called for cubic hermite across
 * keyframes, on the reasoning that piecewise-linear interpolation of 33 raw
 * landmark positions shows a visible direction change at every keyframe. That
 * reasoning is correct for raw landmarks, and it is why the sibling's
 * 15-point scene gets away with linear only because its fight timing is snappy
 * enough to hide it.
 *
 * This plays back through the rig, so what is being interpolated is sixteen
 * joint ANGLES, not sixty-six coordinates. Linearly interpolating an angle
 * sweeps the limb through an arc, which is what a limb actually does; linearly
 * interpolating a wrist position slides it through a chord, which is what looks
 * robotic. Combined with the per-segment eases, eased-linear on angles gives
 * organic motion without hermite's habit of overshooting into anatomically
 * impossible poses at direction changes. Hermite would also smooth straight
 * through the jab's impact frame and kill the pop that SNAP exists to create.
 */

/** Cubic bezier easing solved by bisection. Precise enough, and allocation-free. */
function ease(t: number, c: readonly [number, number, number, number]): number {
  const [x1, y1, x2, y2] = c;
  const bx = (u: number) =>
    3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
  const by = (u: number) =>
    3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;

  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 18; i++) {
    u = (lo + hi) / 2;
    if (bx(u) < t) lo = u;
    else hi = u;
  }
  return by(u);
}

/** Wrap any real number into [0, 1). Handles negative input, unlike `% 1`. */
function wrap01(u: number): number {
  const r = u % 1;
  return r < 0 ? r + 1 : r;
}

export type AutonomousPlayer = {
  /** Write the pose at loop time `t` (seconds) into `out`. Loop only: `t` wraps
   *  at LOOP_SECONDS, so this can never reach a segment parked past the end. */
  sample(t: number, out: Frame): Frame;
  /** The pose at loop time `t`, before it is solved into landmarks. */
  poseAt(t: number): Pose;
  /**
   * The pose `u` of the way through a single named segment, with `u` wrapped
   * into [0, 1) so any value loops. Every segment starts and ends on an
   * identical pose (see SEGMENTS in autonomous-keyframes.ts), so this loops
   * cleanly on its own without needing the rest of the sequence.
   *
   * Not every segment is inside the loop: "walk" sits past LOOP_END_KEYFRAME and
   * this is the only way to play it. Which is the point, since the hero must not
   * wander into a gait halfway through the headline.
   */
  poseAtSegment(name: SegmentName, u: number): Pose;
  /** `poseAtSegment`, solved into landmarks and written into `out`. */
  sampleSegment(name: SegmentName, u: number, out: Frame): Frame;
  /** The hero's cycle, LOOP_SECONDS. Not the length of KEYFRAMES. */
  readonly duration: number;
};

export function createAutonomousPlayer(): AutonomousPlayer {
  // The loop wraps by duplicating the first keyframe as the last target, so the
  // final segment eases back into the opening pose instead of cutting.
  const frames = KEYFRAMES;
  const n = frames.length;

  /**
   * Resolve a time on the authored timeline, reading at most `transitions`
   * transitions and never wrapping.
   *
   * The bound is the whole point. KEYFRAMES is append-only, so anything added
   * lives past the end of the hero's loop, and a player that simply ran the
   * array would fold that new movement into the hero: the figure crossing the
   * headline would break into a walk two thirds of the way through, which is a
   * regression nobody would connect to a keyframe append. Passing the bound in
   * means each caller states how much of the timeline it is entitled to, and the
   * hero's answer never changes.
   *
   * Running off the end returns frames[transitions], the keyframe the last
   * transition was heading for. For the hero that is keyframe 22, NEUTRAL, the
   * same pose the old unbounded version fell through to.
   */
  function poseAtRaw(time: number, transitions: number): Pose {
    let t = time;

    for (let i = 0; i < transitions; i++) {
      const d = DURATIONS[i];
      if (t <= d) {
        const a = frames[i % n];
        const b = frames[(i + 1) % n];
        return lerpPose(a, b, ease(d === 0 ? 1 : t / d, EASES[i]));
      }
      t -= d;
    }
    return frames[transitions % n];
  }

  function poseAt(time: number): Pose {
    let t = time % LOOP_SECONDS;
    if (t < 0) t += LOOP_SECONDS;
    // LOOP_SECONDS is the sum of the FIRST LOOP_END_KEYFRAME durations, not of
    // the array, so this wrap is 0..16.98 no matter what gets appended below.
    return poseAtRaw(t, LOOP_END_KEYFRAME);
  }

  function poseAtSegment(name: SegmentName, u: number): Pose {
    const seg = SEGMENTS[name];
    // Unwrapped, and reading the full timeline: a segment parked past the hero's
    // boundary (walk) would otherwise be folded straight back into the loop by
    // poseAt's modulo and play as something else entirely.
    return poseAtRaw(seg.start + wrap01(u) * seg.span, DURATIONS.length);
  }

  return {
    poseAt,
    sample(t, out) {
      return solve(poseAt(t), out);
    },
    poseAtSegment,
    sampleSegment(name, u, out) {
      return solve(poseAtSegment(name, u), out);
    },
    duration: LOOP_SECONDS,
  };
}

/**
 * The single composed frame: the hero's server-rendered placeholder, the
 * no-JavaScript render, and the whole render under prefers-reduced-motion.
 *
 * Sampled at the guard, not at neutral and not at the overhead press.
 *
 * Neutral reads as an animation that failed to start. The press was the first
 * choice and is wrong for a different reason: arms overhead make the figure
 * tall and narrow, and in the hero it grows straight up into the headline it is
 * supposed to be crossing. The guard is compact, unmistakably a body doing
 * something, and it is the pose that says combat sport without a caption.
 */
export function composedStillFrame(out: Frame = createFrame()): Frame {
  const player = createAutonomousPlayer();
  // Start of the guard hold: everything before keyframe 17.
  const t = DURATIONS.slice(0, 17).reduce((a, b) => a + b, 0);
  return player.sample(t, out);
}
