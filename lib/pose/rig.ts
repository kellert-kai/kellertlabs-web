/**
 * A small forward-kinematics rig that turns ~16 joint angles into 33 landmarks.
 *
 * Why a rig rather than typed landmark data: a keyframe is 33 landmarks x 2
 * coordinates, so five movements at five keyframes each is roughly 1650 numbers.
 * Typed by hand they look wrong, and they drift out of anatomical proportion the
 * moment anyone edits one. Expressed as joint angles a pose is sixteen readable
 * numbers, limb lengths are constant by construction, and a pose can be tweaked
 * without breaking the skeleton.
 *
 * The eventual upgrade is to drive `scripts/author-poses.mjs` over short clips
 * of real movement through the studio's existing Python pipeline
 * (DARCE/Darce/app/tools/posematch/pose.py already does video to 33 world
 * landmarks) and emit these same angle sets. The rig stays either way, because
 * it is also what keeps captured data anatomically clean.
 *
 * Angles are degrees, measured from straight down, positive rotating toward +x
 * (viewer right). So 0 is a limb hanging, 90 is horizontal to the right, 180 is
 * straight up. Anatomical LEFT sits at higher x, matching a person facing the
 * camera and matching what MediaPipe emits.
 */

import { L, N, createFrame, type Frame } from "@/lib/pose/skeleton";

/** Segment lengths in normalized units. Sum roughly matches a 0.86-tall figure. */
const SEG = {
  pelvisHalf: 0.045,
  shoulderHalf: 0.075,
  spine: 0.288,
  neck: 0.062,
  headR: 0.052,
  upperArm: 0.145,
  foreArm: 0.135,
  hand: 0.038,
  thigh: 0.224,
  shin: 0.213,
  heel: 0.026,
  foot: 0.055,
} as const;

export type Pose = {
  /** Pelvis midpoint in normalized space. */
  rootX: number;
  rootY: number;
  /** Spine lean from vertical, positive leans toward +x. */
  lean: number;
  /** Shoulder line roll, positive drops the +x shoulder. Sells rotation.
   *
   *  KNOWN LIMIT: this one parameter rotates the pelvis AND the shoulder line
   *  (both girdles step out at +-90 + roll below), so hip-before-shoulder
   *  sequencing is structurally impossible: measured separation across the jab
   *  is 2e-5 degrees of float noise. The MMA vignette wanted kinetic-chain
   *  timing and had to pivot to an extension timeline because of this. Showing
   *  a real kinetic chain needs a second parameter (pelvis roll separate from
   *  shoulder roll), a rig change, not a keyframe change. */
  roll: number;
  /** Head tilt relative to the spine. */
  headTilt: number;
  /** Arms: upper-arm and forearm angles, per side. */
  lUpper: number;
  lFore: number;
  rUpper: number;
  rFore: number;
  /** Legs: thigh and shin angles, per side. */
  lThigh: number;
  lShin: number;
  rThigh: number;
  rShin: number;
  /** Foot pitch, per side. 0 is flat. */
  lFoot: number;
  rFoot: number;
  /**
   * Arm foreshortening, per side. 1 is full length.
   *
   * The figure faces the camera, so anything thrown along the depth axis, a
   * jab most of all, projects SHORT. Without this the rig draws every limb at
   * full length and a punch toward the viewer looks like a limp reach across
   * the body. Paired with a strong negative z on the same wrist, a scale near
   * 0.5 reads unmistakably as a strike coming at you.
   */
  lArmScale?: number;
  rArmScale?: number;
  /**
   * Leg foreshortening, per side. Same idea as the arms and even more necessary.
   *
   * Squatting is overwhelmingly a sagittal movement, so head-on the thigh
   * points partly at the camera and projects short. Without this the only way
   * for the ankle to stay planted while the pelvis drops is to swing the knee
   * enormously wide, which draws a diamond and reads as a plie rather than a
   * squat. With it, the knee flares a natural few centimetres and the leg
   * shortens, which is what the eye actually sees from the front.
   */
  lLegScale?: number;
  rLegScale?: number;
  /**
   * Per-landmark depth, coarse. Only a handful of poses need real z, so this is
   * a small override map rather than 33 more numbers on every pose.
   */
  z?: Partial<Record<keyof typeof L, number>>;
  /** Uniform depth applied to everything without an override. */
  zBase?: number;
};

const RAD = Math.PI / 180;

/** Project a point `len` away from (x, y) at `deg` from straight down. */
function step(x: number, y: number, deg: number, len: number): [number, number] {
  const a = deg * RAD;
  return [x + Math.sin(a) * len, y + Math.cos(a) * len];
}

/**
 * Resolve a pose into a Frame. Allocation-free when given an output frame, so
 * the player can run without producing garbage every tick.
 */
export function solve(p: Pose, out: Frame = createFrame()): Frame {
  const xy = out.xy;
  const set = (i: number, x: number, y: number) => {
    xy[i * 2] = x;
    xy[i * 2 + 1] = y;
  };

  // --- Pelvis and spine ---------------------------------------------------
  const [lHipX, lHipY] = step(p.rootX, p.rootY, 90 + p.roll, SEG.pelvisHalf);
  const [rHipX, rHipY] = step(p.rootX, p.rootY, -90 + p.roll, SEG.pelvisHalf);
  set(L.L_HIP, lHipX, lHipY);
  set(L.R_HIP, rHipX, rHipY);

  // Spine runs upward, so 180 is straight up and lean tilts it.
  const [neckX, neckY] = step(p.rootX, p.rootY, 180 + p.lean, SEG.spine);

  const [lShX, lShY] = step(neckX, neckY, 90 + p.roll, SEG.shoulderHalf);
  const [rShX, rShY] = step(neckX, neckY, -90 + p.roll, SEG.shoulderHalf);
  set(L.L_SHOULDER, lShX, lShY);
  set(L.R_SHOULDER, rShX, rShY);

  // --- Head ---------------------------------------------------------------
  const [headX, headY] = step(neckX, neckY, 180 + p.lean + p.headTilt, SEG.neck + SEG.headR);
  const tilt = (p.lean + p.headTilt) * RAD;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  // Face cluster is placed relative to the head centre. It is never drawn as
  // bones, but the head circle's radius and tilt are derived from the ears and
  // eyes, so these have to be coherent.
  const face = (dx: number, dy: number): [number, number] => [
    headX + dx * cos - dy * sin,
    headY + dx * sin + dy * cos,
  ];
  set(L.NOSE, ...face(0, SEG.headR * 0.55));
  set(1, ...face(SEG.headR * 0.22, -SEG.headR * 0.08));
  set(L.L_EYE, ...face(SEG.headR * 0.36, -SEG.headR * 0.1));
  set(3, ...face(SEG.headR * 0.5, -SEG.headR * 0.08));
  set(4, ...face(-SEG.headR * 0.22, -SEG.headR * 0.08));
  set(L.R_EYE, ...face(-SEG.headR * 0.36, -SEG.headR * 0.1));
  set(6, ...face(-SEG.headR * 0.5, -SEG.headR * 0.08));
  set(L.L_EAR, ...face(SEG.headR * 0.92, 0));
  set(L.R_EAR, ...face(-SEG.headR * 0.92, 0));
  set(9, ...face(SEG.headR * 0.2, SEG.headR * 0.78));
  set(10, ...face(-SEG.headR * 0.2, SEG.headR * 0.78));

  // --- Arms ---------------------------------------------------------------
  const arm = (
    shX: number,
    shY: number,
    upper: number,
    fore: number,
    elbowI: number,
    wristI: number,
    pinkyI: number,
    indexI: number,
    thumbI: number,
    side: number,
    scale: number,
  ) => {
    const [ex, ey] = step(shX, shY, upper, SEG.upperArm * scale);
    const [wx, wy] = step(ex, ey, fore, SEG.foreArm * scale);
    const [hx, hy] = step(wx, wy, fore, SEG.hand * scale);
    set(elbowI, ex, ey);
    set(wristI, wx, wy);
    set(indexI, hx, hy);
    // Pinky and thumb bracket the index so the hand has a little width. Never
    // drawn as bones, but they keep the landmark set complete and honest.
    set(pinkyI, ...step(wx, wy, fore + side * 12, SEG.hand * 0.92 * scale));
    set(thumbI, ...step(wx, wy, fore - side * 14, SEG.hand * 0.78 * scale));
  };
  arm(lShX, lShY, p.lUpper, p.lFore, L.L_ELBOW, L.L_WRIST, 17, L.L_INDEX, 21, 1, p.lArmScale ?? 1);
  arm(rShX, rShY, p.rUpper, p.rFore, L.R_ELBOW, L.R_WRIST, 18, L.R_INDEX, 22, -1, p.rArmScale ?? 1);

  // --- Legs ---------------------------------------------------------------
  const leg = (
    hipX: number,
    hipY: number,
    thigh: number,
    shin: number,
    footPitch: number,
    kneeI: number,
    ankleI: number,
    heelI: number,
    footI: number,
    side: number,
    scale: number,
  ) => {
    const [kx, ky] = step(hipX, hipY, thigh, SEG.thigh * scale);
    const [ax, ay] = step(kx, ky, shin, SEG.shin * scale);
    set(kneeI, kx, ky);
    set(ankleI, ax, ay);
    // Foot placed by offset rather than by angle. Head-on the foot is almost
    // entirely foreshortened, so what the eye reads is a short wedge at the
    // ankle opening outward. Driving it from an angle produced a long arrow
    // shape pointing off the bottom corner, which looked like a bug.
    const pitch = footPitch / 90; // -1..1, lifts the toe
    set(heelI, ax - side * SEG.heel * 0.42, ay + SEG.heel * (0.82 - pitch * 0.5));
    set(footI, ax + side * SEG.foot * 0.55, ay + SEG.foot * (0.46 - pitch * 0.7));
  };
  leg(lHipX, lHipY, p.lThigh, p.lShin, p.lFoot, L.L_KNEE, L.L_ANKLE, L.L_HEEL, L.L_FOOT, 1, p.lLegScale ?? 1);
  leg(rHipX, rHipY, p.rThigh, p.rShin, p.rFoot, L.R_KNEE, L.R_ANKLE, L.R_HEEL, L.R_FOOT, -1, p.rLegScale ?? 1);

  // --- Depth --------------------------------------------------------------
  const base = p.zBase ?? 0;
  out.z.fill(base);
  if (p.z) {
    for (const key of Object.keys(p.z) as Array<keyof typeof L>) {
      out.z[L[key]] = p.z[key] as number;
    }
  }
  for (let i = 0; i < N; i++) out.vis[i] = 1;

  return out;
}

/** Blend two poses. Angles interpolate cleanly, which is the point of the rig. */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const n = (k: keyof Pose) => {
    const av = a[k] as number;
    const bv = b[k] as number;
    return av + (bv - av) * t;
  };
  return {
    rootX: n("rootX"),
    rootY: n("rootY"),
    lean: n("lean"),
    roll: n("roll"),
    headTilt: n("headTilt"),
    lUpper: n("lUpper"),
    lFore: n("lFore"),
    rUpper: n("rUpper"),
    rFore: n("rFore"),
    lThigh: n("lThigh"),
    lShin: n("lShin"),
    rThigh: n("rThigh"),
    rShin: n("rShin"),
    lFoot: n("lFoot"),
    rFoot: n("rFoot"),
    lArmScale: (a.lArmScale ?? 1) + ((b.lArmScale ?? 1) - (a.lArmScale ?? 1)) * t,
    rArmScale: (a.rArmScale ?? 1) + ((b.rArmScale ?? 1) - (a.rArmScale ?? 1)) * t,
    lLegScale: (a.lLegScale ?? 1) + ((b.lLegScale ?? 1) - (a.lLegScale ?? 1)) * t,
    rLegScale: (a.rLegScale ?? 1) + ((b.rLegScale ?? 1) - (a.rLegScale ?? 1)) * t,
    zBase: (a.zBase ?? 0) + ((b.zBase ?? 0) - (a.zBase ?? 0)) * t,
    z: blendZ(a.z, b.z, t),
  };
}

function blendZ(
  a: Pose["z"],
  b: Pose["z"],
  t: number,
): Pose["z"] {
  if (!a && !b) return undefined;
  const keys = new Set([
    ...Object.keys(a ?? {}),
    ...Object.keys(b ?? {}),
  ]) as Set<keyof typeof L>;
  const out: Partial<Record<keyof typeof L, number>> = {};
  for (const k of keys) {
    const av = a?.[k] ?? 0;
    const bv = b?.[k] ?? 0;
    out[k] = av + (bv - av) * t;
  }
  return out;
}
