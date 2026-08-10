import type { Pose } from "@/lib/pose/rig";

/**
 * The autonomous loop: one body demonstrating range, 16.98 seconds long.
 *
 * This is what 95% of visitors see, and it has to be good enough that the site
 * would still be worth shipping if the camera feature did not exist.
 *
 * Movement selection is constrained by an honest fact about the renderer: the
 * figure faces the camera, so movement in the sagittal plane (a running stride,
 * a deadlift) foreshortens into near-nothing. Rather than animate movements
 * that read badly head-on, the loop picks movements that are strong in the
 * frontal plane, and uses the depth channel plus arm foreshortening for the one
 * beat that genuinely travels toward the viewer, the jab.
 *
 * Order matters: it ends on the fight beat, so the DARCE connection is the last
 * thing seen before the loop resets.
 *
 *   settle -> squat -> overhead press -> lateral lunge -> guard, jab, recover
 *
 * Each movement is separated by a return to neutral, so the loop reads as a
 * body demonstrating things rather than a seizure of poses.
 */

/** Neutral standing. Every movement departs from and returns to this. */
export const NEUTRAL: Pose = {
  rootX: 0.5,
  rootY: 0.5,
  lean: 0,
  roll: 0,
  headTilt: 0,
  lUpper: 6,
  lFore: 8,
  rUpper: -6,
  rFore: -8,
  lThigh: 2,
  lShin: 1,
  rThigh: -2,
  rShin: -1,
  lFoot: 0,
  rFoot: 0,
};

const p = (over: Partial<Pose>): Pose => ({ ...NEUTRAL, ...over });

/**
 * Squat angles are solved, not guessed, so the ankles stay planted while the
 * pelvis drops and the knees flare only as far as a real squat flares.
 *
 * Constraints, with thigh 0.224 and shin 0.213 scaled by s:
 *   ankle stays under the hip:  0.224 s sin(A) + 0.213 s sin(B) = 0
 *   pelvis drops to rootY:      0.224 s cos(A) + 0.213 s cos(B) = 0.937 - rootY
 *
 * Solving at s = 1 forces A near 38 degrees, which throws the knee 0.138 wide
 * and draws a diamond: a plie, not a squat. The missing variable is that a
 * squat is a sagittal movement, so head-on the thigh points partly at the
 * camera and projects short. Solving with s free gives a natural few
 * centimetres of knee flare and a shortened leg, which is what the eye sees:
 *   rootY 0.53 -> s 0.943, A 9,  B -9.5
 *   rootY 0.55 -> s 0.906, A 12, B -12.6
 *   rootY 0.60 -> s 0.813, A 18, B -19
 */
export const KEYFRAMES: Pose[] = [
  // --- Settle and breathe -------------------------------------------------
  NEUTRAL,
  p({ rootY: 0.4965, roll: 1.2, headTilt: -1 }),
  p({ rootY: 0.5015, roll: -1.2, headTilt: 1 }),
  NEUTRAL,

  // --- Squat. Health and strength: the hip, knee and ankle chain working. --
  p({
    rootY: 0.55,
    lThigh: 12,
    lShin: -12.6,
    rThigh: -12,
    rShin: 12.6,
    lLegScale: 0.906,
    rLegScale: 0.906,
    lUpper: 16,
    lFore: 26,
    rUpper: -16,
    rFore: -26,
    zBase: -0.02,
  }),
  p({
    rootY: 0.6,
    lThigh: 18,
    lShin: -19,
    rThigh: -18,
    rShin: 19,
    lLegScale: 0.813,
    rLegScale: 0.813,
    lUpper: 20,
    lFore: 34,
    rUpper: -20,
    rFore: -34,
    headTilt: 2,
    zBase: -0.04,
    z: {
      L_KNEE: -0.16,
      R_KNEE: -0.16,
      L_WRIST: -0.2,
      R_WRIST: -0.2,
      L_INDEX: -0.22,
      R_INDEX: -0.22,
    },
  }),
  p({
    rootY: 0.53,
    lThigh: 9,
    lShin: -9.5,
    rThigh: -9,
    rShin: 9.5,
    lLegScale: 0.943,
    rLegScale: 0.943,
    lUpper: 12,
    lFore: 18,
    rUpper: -12,
    rFore: -18,
  }),
  NEUTRAL,

  // --- Overhead press. Fitness and mobility, and the most frontal-plane
  //     readable movement in the set: full extension, top to bottom.
  p({ lUpper: 62, lFore: 78, rUpper: -62, rFore: -78 }),
  p({ lUpper: 128, lFore: 150, rUpper: -128, rFore: -150, rootY: 0.497 }),
  p({
    lUpper: 168,
    lFore: 176,
    rUpper: -168,
    rFore: -176,
    rootY: 0.492,
    headTilt: -3,
    lThigh: 1,
    rThigh: -1,
  }),
  p({ lUpper: 110, lFore: 128, rUpper: -110, rFore: -128, rootY: 0.499 }),
  NEUTRAL,

  // --- Lateral lunge. Weight genuinely shifts across the frame, which is the
  //     one thing a front view shows better than any other angle.
  p({ rootX: 0.522, rootY: 0.528, roll: 2, lUpper: 26, lFore: 40, rUpper: -18, rFore: -30 }),
  // Weight side bent and foreshortened, trail leg straight and extended
  // laterally. Solved the same way as the squat so both feet stay planted:
  // bent leg s 0.88 / A 15 / B -8 lands its ankle at x 0.618, and the straight
  // leg (A = B, so it draws as one line) at s 0.9 / -15.2 reaches x 0.40.
  p({
    rootX: 0.548,
    rootY: 0.558,
    roll: 3.5,
    headTilt: -2,
    lThigh: 15,
    lShin: -8,
    lLegScale: 0.88,
    rThigh: -15.2,
    rShin: -15.2,
    rLegScale: 0.9,
    lUpper: 40,
    lFore: 58,
    rUpper: -26,
    rFore: -44,
    zBase: -0.02,
    z: { L_KNEE: -0.12 },
  }),
  p({ rootX: 0.524, rootY: 0.526, roll: 2, lUpper: 24, lFore: 36, rUpper: -16, rFore: -28 }),
  NEUTRAL,

  // --- Guard, jab, recover. The fight beat, and the last thing seen before
  //     the loop resets.
  // Guard. The arms are foreshortened as well as angled: a guard holds the
  // hands FORWARD, so head-on the arm projects short and the silhouette pulls
  // in tight. Drawn at full length the same angles splay into a hands-up
  // surrender, which was the first thing this looked like.
  p({
    rootX: 0.506,
    roll: 2,
    headTilt: 3,
    lUpper: 68,
    lFore: 184,
    lArmScale: 0.72,
    rUpper: -64,
    rFore: -180,
    rArmScale: 0.74,
    lThigh: 4,
    rThigh: -6,
    zBase: -0.02,
    z: { L_ELBOW: -0.14, L_WRIST: -0.24, R_ELBOW: -0.12, R_WRIST: -0.22 },
  }),
  // Coil. Small, and away from the target, so the strike has somewhere to come
  // from. Velocity flows through it rather than stopping.
  p({
    rootX: 0.5,
    roll: 4.5,
    headTilt: 3,
    lUpper: 62,
    lFore: 188,
    lArmScale: 0.76,
    rUpper: -66,
    rFore: -180,
    rArmScale: 0.72,
    lThigh: 4,
    rThigh: -6,
    zBase: -0.01,
    z: { L_ELBOW: -0.1, L_WRIST: -0.18, R_ELBOW: -0.14, R_WRIST: -0.26 },
  }),
  // Jab. The lead arm is drawn at 0.42 length with a hard negative z: it is
  // travelling at the viewer, not across the frame. Deliberately overshot past
  // natural extension so the recovery reads as pop and settle rather than a stop.
  p({
    rootX: 0.514,
    roll: -3,
    headTilt: 1,
    lUpper: 80,
    lFore: 150,
    lArmScale: 0.4,
    rUpper: -62,
    rFore: -182,
    rArmScale: 0.7,
    lThigh: 6,
    rThigh: -4,
    zBase: -0.03,
    z: {
      L_SHOULDER: -0.16,
      L_ELBOW: -0.4,
      L_WRIST: -0.72,
      L_INDEX: -0.8,
      R_WRIST: -0.22,
    },
  }),
  // Recover through natural extension, back to guard. The arm passes through a
  // longer projection than the guard holds, which is what sells the overshoot.
  p({
    rootX: 0.508,
    roll: 1,
    headTilt: 2,
    lUpper: 74,
    lFore: 170,
    lArmScale: 0.62,
    rUpper: -64,
    rFore: -180,
    rArmScale: 0.72,
    lThigh: 4,
    rThigh: -6,
    zBase: -0.02,
    z: { L_ELBOW: -0.22, L_WRIST: -0.42, R_WRIST: -0.22 },
  }),
  p({
    rootX: 0.506,
    roll: 2,
    headTilt: 3,
    lUpper: 68,
    lFore: 184,
    lArmScale: 0.72,
    rUpper: -64,
    rFore: -180,
    rArmScale: 0.74,
    lThigh: 4,
    rThigh: -6,
    zBase: -0.02,
    z: { L_ELBOW: -0.14, L_WRIST: -0.24, R_ELBOW: -0.12, R_WRIST: -0.22 },
  }),
  NEUTRAL,
];

/**
 * Seconds for each transition, keyframe i to i+1. Length = KEYFRAMES.length - 1:
 * the final keyframe is the wrap target, a duplicate of the first, so there is
 * one fewer transition than there are keyframes.
 */
export const DURATIONS: number[] = [
  1.5, 1.5, 1.4, // settle and breathe
  0.85, 0.7, 0.65, 0.8, // squat
  0.75, 0.55, 0.5, 0.6, 0.8, // press
  0.7, 0.75, 0.65, 0.85, // lunge
  0.85, 0.28, 0.16, 0.2, 0.34, 1.6, // guard, jab, recover, hold
];

type Bezier = readonly [number, number, number, number];

/**
 * Named eases ported verbatim from the sibling's sparring-poses.ts, where they
 * were tuned against real fight footage. They are the difference between a
 * figure that moves and a figure that has weight.
 */
const COIL: Bezier = [0.4, 0, 0.6, 0.8]; // keeps velocity flowing into a strike
const SNAP: Bezier = [0.2, 0.85, 0.25, 1]; // explode, then hard decelerate
const RECOVER: Bezier = [0.45, 0.05, 0.35, 1]; // pull back through extension
const SINE: Bezier = [0.37, 0, 0.63, 1]; // breath and settle
const EASE: Bezier = [0.33, 0, 0.24, 1]; // general purpose

export const EASES: Bezier[] = [
  SINE, SINE, SINE,
  EASE, RECOVER, EASE, SINE,
  EASE, EASE, RECOVER, EASE, SINE,
  EASE, RECOVER, EASE, SINE,
  EASE, COIL, SNAP, RECOVER, EASE, SINE,
];

export const LOOP_SECONDS = DURATIONS.reduce((a, b) => a + b, 0);

/** Cumulative time at the start of keyframe k: sum of the first k durations. */
const at = (k: number) => DURATIONS.slice(0, k).reduce((a, b) => a + b, 0);

export type SegmentName = "breathe" | "squat" | "press" | "lunge" | "jab";

/**
 * Named windows into the loop, derived from DURATIONS rather than hardcoded so
 * they stay correct if a duration above changes. Each boundary lands on
 * keyframe 3, 7, 12, 16, 17 or 21, and those keyframes are either NEUTRAL (3,
 * 7, 12, 16) or the identical guard pose (17 and 21), so every segment starts
 * and ends on the same pose. That means `start + u*span` with u wrapped into
 * 0..1 loops cleanly, with no jump at the seam.
 */
export const SEGMENTS: Record<SegmentName, { start: number; span: number }> = {
  breathe: { start: at(0), span: at(3) - at(0) },
  squat: { start: at(3), span: at(7) - at(3) },
  press: { start: at(7), span: at(12) - at(7) },
  lunge: { start: at(12), span: at(16) - at(12) },
  jab: { start: at(17), span: at(21) - at(17) },
};
