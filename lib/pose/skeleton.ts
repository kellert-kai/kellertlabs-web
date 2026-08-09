/**
 * The 33-landmark vocabulary. One vocabulary for both the autonomous figure and
 * the live mirrored figure, so a single renderer serves both and the cross-fade
 * between them is a blend rather than a swap.
 *
 * The order below is BlazePose's, copied exactly from the studio's own pipeline
 * at ~/Desktop/DARCE/Darce/app/tools/posematch/pose.py (LANDMARK_NAMES). It is
 * also what the DARCE Android module consumes via
 * com.google.mediapipe:tasks-vision. Keeping the web hero on the identical
 * schema is the reason "this is our inference stack, in your browser" is a true
 * statement rather than a marketing one.
 */

export const LANDMARKS = [
  "nose",
  "left_eye_inner",
  "left_eye",
  "left_eye_outer",
  "right_eye_inner",
  "right_eye",
  "right_eye_outer",
  "left_ear",
  "right_ear",
  "mouth_left",
  "mouth_right",
  "left_shoulder",
  "right_shoulder",
  "left_elbow",
  "right_elbow",
  "left_wrist",
  "right_wrist",
  "left_pinky",
  "right_pinky",
  "left_index",
  "right_index",
  "left_thumb",
  "right_thumb",
  "left_hip",
  "right_hip",
  "left_knee",
  "right_knee",
  "left_ankle",
  "right_ankle",
  "left_heel",
  "right_heel",
  "left_foot_index",
  "right_foot_index",
] as const;

export const N = LANDMARKS.length; // 33

/** Named indices, so nothing downstream hardcodes a magic number. */
export const L = {
  NOSE: 0,
  L_EYE: 2,
  R_EYE: 5,
  L_EAR: 7,
  R_EAR: 8,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_WRIST: 15,
  R_WRIST: 16,
  L_INDEX: 19,
  R_INDEX: 20,
  L_HIP: 23,
  R_HIP: 24,
  L_KNEE: 25,
  R_KNEE: 26,
  L_ANKLE: 27,
  R_ANKLE: 28,
  L_HEEL: 29,
  R_HEEL: 30,
  L_FOOT: 31,
  R_FOOT: 32,
} as const;

/**
 * Mirroring is not just `x -> 1 - x`. Raising your right hand must raise the
 * figure's hand on the same side of the screen, which everyone expects and
 * which looks broken when wrong. But flipping x alone leaves every left/right
 * index pointing at the wrong limb, so all side-dependent logic (bone lengths,
 * per-side emphasis, the foot planted on the ground) silently inverts. The swap
 * table below is applied together with the x flip, never separately.
 */
export const MIRROR_SWAP: ReadonlyArray<readonly [number, number]> = [
  [1, 4],
  [2, 5],
  [3, 6],
  [7, 8],
  [9, 10],
  [11, 12],
  [13, 14],
  [15, 16],
  [17, 18],
  [19, 20],
  [21, 22],
  [23, 24],
  [25, 26],
  [27, 28],
  [29, 30],
  [31, 32],
];

/**
 * Bone groups drive stroke weight. The face mesh (landmarks 1 to 10) is
 * deliberately absent: at this scale eyes, ears and mouth read as noise and
 * make the figure look like a debug overlay. The head is drawn instead as a
 * circle whose radius comes from ear-to-ear distance and whose tilt comes from
 * the eye line, which is the trick that makes a stick figure read as a person.
 */
export type BoneGroup = "spine" | "limb" | "extremity";

export type Bone = readonly [a: number, b: number, group: BoneGroup];

export const BONES: readonly Bone[] = [
  // Torso. Drawn first and heaviest: it is the mass everything else hangs off.
  [L.L_SHOULDER, L.R_SHOULDER, "spine"],
  [L.L_SHOULDER, L.L_HIP, "spine"],
  [L.R_SHOULDER, L.R_HIP, "spine"],
  [L.L_HIP, L.R_HIP, "spine"],

  // Arms
  [L.L_SHOULDER, L.L_ELBOW, "limb"],
  [L.L_ELBOW, L.L_WRIST, "limb"],
  [L.R_SHOULDER, L.R_ELBOW, "limb"],
  [L.R_ELBOW, L.R_WRIST, "limb"],

  // Hands, reduced to one bone each. Enough to give the hand a direction,
  // which reads as intent on a strike, without drawing a cluttered claw.
  [L.L_WRIST, L.L_INDEX, "extremity"],
  [L.R_WRIST, L.R_INDEX, "extremity"],

  // Legs
  [L.L_HIP, L.L_KNEE, "limb"],
  [L.L_KNEE, L.L_ANKLE, "limb"],
  [L.R_HIP, L.R_KNEE, "limb"],
  [L.R_KNEE, L.R_ANKLE, "limb"],

  // Feet. Kept in full, unlike the hands: which way a foot points and whether
  // the heel is down is most of what makes a stance read as a stance. This is
  // also one of the reasons this runs on BlazePose rather than MoveNet, whose
  // 17 COCO keypoints have no feet at all.
  [L.L_ANKLE, L.L_HEEL, "extremity"],
  [L.L_HEEL, L.L_FOOT, "extremity"],
  [L.R_ANKLE, L.R_HEEL, "extremity"],
  [L.R_HEEL, L.R_FOOT, "extremity"],
];

/**
 * Joints drawn as dots when idle.
 *
 * Deliberately not all 33. Every landmark rendered as a visible dot, pinkies
 * and heels included, is the visual signature of an unedited MediaPipe sample,
 * and it buries the line work under confetti. Twelve major joints read as an
 * articulated body.
 *
 * Live mode draws the full 33, which is both more instrumented-looking and
 * makes the telemetry line's "33 LANDMARKS" claim literally visible. That
 * difference is deliberate: more detail appears exactly when there is more
 * actually being measured.
 */
export const MAJOR_JOINTS: readonly number[] = [
  L.L_SHOULDER,
  L.R_SHOULDER,
  L.L_ELBOW,
  L.R_ELBOW,
  L.L_WRIST,
  L.R_WRIST,
  L.L_HIP,
  L.R_HIP,
  L.L_KNEE,
  L.R_KNEE,
  L.L_ANKLE,
  L.R_ANKLE,
];

/**
 * One pose, in flat typed arrays so the render loop never allocates.
 *
 * Coordinates are normalized image space (0..1, y down), which is the space
 * MediaPipe emits and the space the autonomous keyframes are authored in.
 * Keeping both sources in one space is what lets the two blend.
 *
 * `z` is depth in roughly the same units as x, negative toward the camera.
 * `vis` is 0..1 confidence; the renderer fades a bone out rather than drawing
 * a confident-looking line through a landmark it cannot actually see.
 */
export type Frame = {
  xy: Float32Array; // length 66, [x0, y0, x1, y1, ...]
  z: Float32Array; // length 33
  vis: Float32Array; // length 33
};

export function createFrame(): Frame {
  return {
    xy: new Float32Array(N * 2),
    z: new Float32Array(N),
    vis: new Float32Array(N).fill(1),
  };
}

export function copyFrame(src: Frame, dst: Frame): void {
  dst.xy.set(src.xy);
  dst.z.set(src.z);
  dst.vis.set(src.vis);
}

/** Linear blend of two frames into `out`. Used by the autonomous/live handoff. */
export function lerpFrame(a: Frame, b: Frame, t: number, out: Frame): void {
  for (let i = 0; i < N * 2; i++) out.xy[i] = a.xy[i] + (b.xy[i] - a.xy[i]) * t;
  for (let i = 0; i < N; i++) {
    out.z[i] = a.z[i] + (b.z[i] - a.z[i]) * t;
    out.vis[i] = a.vis[i] + (b.vis[i] - a.vis[i]) * t;
  }
}

/** Mirror in place: flip x about 0.5 and swap every left/right index pair. */
export function mirrorFrame(f: Frame): void {
  for (let i = 0; i < N; i++) f.xy[i * 2] = 1 - f.xy[i * 2];
  for (const [a, b] of MIRROR_SWAP) {
    let t = f.xy[a * 2];
    f.xy[a * 2] = f.xy[b * 2];
    f.xy[b * 2] = t;
    t = f.xy[a * 2 + 1];
    f.xy[a * 2 + 1] = f.xy[b * 2 + 1];
    f.xy[b * 2 + 1] = t;
    t = f.z[a];
    f.z[a] = f.z[b];
    f.z[b] = t;
    t = f.vis[a];
    f.vis[a] = f.vis[b];
    f.vis[b] = t;
  }
}

/** Midpoint of two landmarks, written into `out` as [x, y]. */
export function mid(f: Frame, a: number, b: number, out: [number, number]): [number, number] {
  out[0] = (f.xy[a * 2] + f.xy[b * 2]) / 2;
  out[1] = (f.xy[a * 2 + 1] + f.xy[b * 2 + 1]) / 2;
  return out;
}

export const dist = (f: Frame, a: number, b: number): number =>
  Math.hypot(f.xy[a * 2] - f.xy[b * 2], f.xy[a * 2 + 1] - f.xy[b * 2 + 1]);
