import { solve, type Pose } from "@/lib/pose/rig";
import { L, createFrame } from "@/lib/pose/skeleton";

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
 * The two contact poses of the walk, pulled out and named for two reasons: the
 * cycle uses the left one twice (its last keyframe IS its first, which is what
 * makes SEGMENTS.walk wrap without a seam), and STRIDE_LENGTH is solved from
 * both. The rest of the gait is authored inline in KEYFRAMES below.
 *
 * The walk is read as three-quarter, not head-on. A gait is sagittal, and this
 * file's opening note is that sagittal movement foreshortens into nothing from
 * the front: a head-on walk is a figure marching on the spot with no stride to
 * measure at all. Turning the body puts the scissor in the picture plane, which
 * is the only thing that makes STRIDE_LENGTH a real number rather than a wish.
 *
 * The consequence to expect, and not to "fix": the two contacts are NOT mirror
 * images on screen, even though every angle in them is. The pelvis is 0.09 wide,
 * so a lead leg either departs from the hip on its own side, an open scissor
 * whose ankles land 0.319 apart, or from the hip across the body, a crossed one
 * that lands 0.139 apart. That is the projection of a three-quarter view rather
 * than a limp, and it is exactly why STRIDE_LENGTH has to be solved from both
 * contacts instead of doubled from one.
 *
 * Arms swing contralateral, but the swing is carried by foreshortening and
 * depth rather than by angle, which is the same trick the jab uses. An in-plane
 * arm swing cannot express opposition here at all: forward is +x for BOTH arms,
 * so a left arm going back and a right arm going forward move the two hands the
 * same way across the frame and the figure flaps instead of walking. Arm reach
 * is 0.318 against a 0.15 shoulder span, so any swing wide enough to separate
 * the hands drags both of them across the pelvis. lArmScale/rArmScale plus z say
 * it without the tangle: the forward arm is short, bent and near, the trailing
 * arm long, straight and far.
 *
 * rootY is solved rather than styled. The ground line is held at y 0.937, the
 * ankle height of NEUTRAL, so the walker stands on the same floor as every other
 * figure on the site. Splayed legs reach less far down than straight ones, so
 * the pelvis drops at contact and rises at passing on its own; the 0.012 bob
 * that falls out is a consequence of the leg angles rather than a number anyone
 * picked. It also caps the stride, because a longer step needs a wider splay and
 * a wider splay bobs like a hop.
 *
 * `lean` stays 0 throughout. Its sign is documented backwards in rig.ts, where
 * step(180 + lean) sends a positive lean toward -x, and no keyframe above uses
 * it, so a walk cycle is not the place to find that out.
 */
const WALK_CONTACT_LEFT: Pose = p({
  rootY: 0.514,
  roll: 1,
  headTilt: -1,
  lThigh: 15,
  lShin: 13,
  lFoot: 22, // lead heel down, toe up
  rThigh: -13,
  rShin: -20,
  rFoot: -26, // trail heel lifted, pushing off
  lUpper: 8,
  lFore: 9,
  lArmScale: 0.99,
  rUpper: -4,
  rFore: -22,
  rArmScale: 0.84,
  z: {
    L_KNEE: -0.06,
    L_ANKLE: -0.1,
    R_KNEE: 0.06,
    R_ANKLE: 0.1,
    R_ELBOW: -0.1,
    R_WRIST: -0.24,
    R_INDEX: -0.28,
    L_WRIST: 0.12,
    L_INDEX: 0.14,
  },
});

/**
 * Contact with the right leg leading: the crossed scissor described above.
 *
 * Every angle is the exact mirror of the pose above, roles swapped, and rootY is
 * the same. All of the on-screen difference between the two contacts is the
 * pelvis, and that is the whole argument for solving STRIDE_LENGTH instead of
 * doubling one step: identical joint angles do not make identical steps here.
 */
const WALK_CONTACT_RIGHT: Pose = p({
  rootY: 0.514,
  roll: -1,
  headTilt: 1,
  rThigh: 15,
  rShin: 13,
  rFoot: 22,
  lThigh: -13,
  lShin: -20,
  lFoot: -26,
  rUpper: -8,
  rFore: -9,
  rArmScale: 0.99,
  lUpper: 4,
  lFore: 22,
  lArmScale: 0.84,
  z: {
    R_KNEE: -0.06,
    R_ANKLE: -0.1,
    L_KNEE: 0.06,
    L_ANKLE: 0.1,
    L_ELBOW: -0.1,
    L_WRIST: -0.24,
    L_INDEX: -0.28,
    R_WRIST: 0.12,
    R_INDEX: 0.14,
  },
});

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
  NEUTRAL, // <- LOOP_END_KEYFRAME. The hero's loop wraps HERE and never reads on.

  // --- Walk. Outside the loop above, and the only thing down here. It drives
  //     the traveling figure, which steps forward as the reader scrolls down,
  //     backward as they scroll up, and stands still when they stop. Reachable
  //     only through SEGMENTS.walk; see WALK_CONTACT_LEFT for how it is built
  //     and why the two contacts look different from each other.
  //
  //     Four phases, the standard cycle: contact, passing, contact, passing,
  //     then back to the first contact. 1.16 s end to end, which is two steps in
  //     1.16 s, or 103 steps per minute. Unhurried walking pace.
  WALK_CONTACT_LEFT,
  // Passing, left leg supporting. The swing knee comes through under its own hip
  // (thigh forward, shin tucked back by the same angle, so the ankle lands
  // almost directly below the hip) and clears the floor by 0.009. The pelvis is
  // at its high point over a near-straight stance leg, and drops toward the
  // swing side, which is what a pelvis does in single support.
  p({
    rootY: 0.502,
    roll: 2.5,
    lThigh: 1,
    lShin: 0,
    rThigh: 14,
    rShin: -14,
    rFoot: 6, // swing foot dorsiflexed for clearance
    lUpper: 6,
    lFore: 15,
    lArmScale: 0.92,
    rUpper: -6,
    rFore: -15,
    rArmScale: 0.92,
    z: { R_KNEE: -0.08, R_ANKLE: -0.06 },
  }),
  WALK_CONTACT_RIGHT,
  // Passing, right leg supporting. Only the stance leg mirrors the pose above.
  // The swing leg does NOT: forward is +x for whichever leg is swinging, so both
  // passes carry the same thigh 14 / shin -14 and flipping their signs here
  // would step the figure backward every second stride. The arms being identical
  // in both is correct on its own terms: passing is where an arm swing crosses
  // through neutral, so it is the one phase with nothing to tell apart.
  p({
    rootY: 0.502,
    roll: -2.5,
    rThigh: -1,
    rShin: 0,
    lThigh: 14,
    lShin: -14,
    lFoot: 6,
    lUpper: 6,
    lFore: 15,
    lArmScale: 0.92,
    rUpper: -6,
    rFore: -15,
    rArmScale: 0.92,
    z: { L_KNEE: -0.08, L_ANKLE: -0.06 },
  }),
  WALK_CONTACT_LEFT, // the wrap target, the identical object, so there is no seam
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
  // The hero's loop ends on the line above, at LOOP_END_KEYFRAME, and its 16.98
  // seconds are the sum of exactly those durations. Nothing below is reachable
  // from a loop time.
  //
  // The 0.9 is a bridge, neutral into the first contact, and it is never played
  // by anything: no player crosses the boundary. It is here so at() stays
  // defined across the whole array and so the walk's window opens strictly after
  // the wrap rather than exactly on it.
  0.9,
  0.29, 0.29, 0.29, 0.29, // walk: contact, passing, contact, passing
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
/**
 * Near linear, corners rounded only enough to hide the direction change.
 *
 * A walk is the one movement here with no accents in it. Every ease above parks
 * velocity at zero on arrival, which is right for a body settling or a punch
 * landing and wrong for a gait: at four keyframes per cycle it puts four
 * hesitations in every stride and the figure marches. Entry and exit slope here
 * are 0.86 rather than SINE's 0, so the cycle keeps moving through its own
 * keyframes.
 */
const GAIT: Bezier = [0.35, 0.3, 0.65, 0.7];

export const EASES: Bezier[] = [
  SINE, SINE, SINE,
  EASE, RECOVER, EASE, SINE,
  EASE, EASE, RECOVER, EASE, SINE,
  EASE, RECOVER, EASE, SINE,
  EASE, COIL, SNAP, RECOVER, EASE, SINE,
  EASE, // the unplayed bridge
  GAIT, GAIT, GAIT, GAIT, // walk
];

/** Cumulative time at the start of keyframe k: sum of the first k durations. */
const at = (k: number) => DURATIONS.slice(0, k).reduce((a, b) => a + b, 0);

/**
 * Where the hero's loop ends, as a keyframe index.
 *
 * KEYFRAMES is append-only and everything upstream is indexed by position, so
 * new movements can only ever be added past the end. The hero, though, plays the
 * WHOLE array by time, so an appended movement would silently join its loop:
 * the figure crossing the headline would break into a walk two thirds of the way
 * through. This constant is the boundary that stops that. The loop is keyframes
 * 0..22 and the 22 transitions between them, and the player wraps at
 * LOOP_SECONDS rather than at the length of the array.
 *
 * It is deliberately both counts at once, which holds because the timeline
 * starts at keyframe 0: the index of the wrapping keyframe, and the number of
 * transitions the hero plays. autonomous.ts relies on the second reading.
 */
export const LOOP_END_KEYFRAME = 22;

/** The hero's cycle: 16.98 s. Must not grow when keyframes are appended. */
export const LOOP_SECONDS = at(LOOP_END_KEYFRAME);

/**
 * The whole authored array, hero loop plus everything parked past it. Nothing
 * plays this end to end; it exists so a caller can tell the two apart, and so
 * the gap between it and LOOP_SECONDS is visible rather than implied.
 */
export const TIMELINE_SECONDS = at(KEYFRAMES.length - 1);

export type SegmentName = "breathe" | "squat" | "press" | "lunge" | "jab" | "walk";

/**
 * Named windows into the timeline, derived from DURATIONS rather than hardcoded
 * so they stay correct if a duration above changes. Each boundary lands on
 * keyframe 3, 7, 12, 16, 17, 21, 23 or 27, and those keyframes are either
 * NEUTRAL (3, 7, 12, 16), the identical guard pose (17 and 21) or the identical
 * WALK_CONTACT_LEFT object (23 and 27), so every segment starts and ends on the
 * same pose. That means `start + u*span` with u wrapped into 0..1 loops cleanly,
 * with no jump at the seam.
 *
 * Four of the five are windows into the hero's loop. "walk" is not: it opens
 * after LOOP_SECONDS, which is the only reason the hero can carry a gait in its
 * keyframe array without ever playing one.
 */
export const SEGMENTS: Record<SegmentName, { start: number; span: number }> = {
  breathe: { start: at(0), span: at(3) - at(0) },
  squat: { start: at(3), span: at(7) - at(3) },
  press: { start: at(7), span: at(12) - at(7) },
  lunge: { start: at(12), span: at(16) - at(12) },
  jab: { start: at(17), span: at(21) - at(17) },
  // Keyframes 23 to 27, which is past LOOP_END_KEYFRAME: the only way in is
  // this window. Both ends are the identical WALK_CONTACT_LEFT object, so the
  // same start-and-end-on-one-pose rule holds and the cycle wraps clean.
  walk: { start: at(23), span: at(27) - at(23) },
};

/**
 * How far one full walk cycle carries the figure, in the units rootX is in.
 *
 * SOLVED from the two contact poses, not typed. At a contact both feet are on
 * the floor, so the gap between the ankles is that step; a cycle is two steps,
 * and the two are not the same size (see WALK_CONTACT_LEFT: one scissor opens
 * from the near hips, the other crosses). Doubling either one lands nearly 40%
 * out, and it would go on being wrong silently the moment anyone retouched a
 * thigh angle. Solving it keeps the number true of the rig, which is the bar for
 * anything this site is willing to set in mono.
 *
 * The gait itself walks on the spot: rootX never moves. A consumer translating
 * the figure multiplies completed cycles by this.
 */
const ankleSpread = (pose: Pose): number => {
  const f = solve(pose, createFrame());
  return Math.abs(f.xy[L.L_ANKLE * 2] - f.xy[L.R_ANKLE * 2]);
};

export const STRIDE_LENGTH = ankleSpread(WALK_CONTACT_LEFT) + ankleSpread(WALK_CONTACT_RIGHT);

/**
 * The same distance in torso lengths, hip line to shoulder line, also measured
 * off a solved frame. Normalized units are the honest ones for moving the rig,
 * but they mean nothing to a reader; torsos is a number a person can picture.
 */
const TORSO_LENGTH = (() => {
  const f = solve(NEUTRAL, createFrame());
  const hipX = (f.xy[L.L_HIP * 2] + f.xy[L.R_HIP * 2]) / 2;
  const hipY = (f.xy[L.L_HIP * 2 + 1] + f.xy[L.R_HIP * 2 + 1]) / 2;
  const shX = (f.xy[L.L_SHOULDER * 2] + f.xy[L.R_SHOULDER * 2]) / 2;
  const shY = (f.xy[L.L_SHOULDER * 2 + 1] + f.xy[L.R_SHOULDER * 2 + 1]) / 2;
  return Math.hypot(shX - hipX, shY - hipY);
})();

export const STRIDE_LENGTH_TORSOS = STRIDE_LENGTH / TORSO_LENGTH;
