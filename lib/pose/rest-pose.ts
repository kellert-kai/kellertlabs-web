import { N, createFrame, type Frame } from "@/lib/pose/skeleton";

/**
 * The neutral standing pose, hand-authored in normalized image space.
 *
 * This one pose does three jobs, which is why it is worth authoring by hand
 * rather than capturing:
 *   1. the composed frame shown under `prefers-reduced-motion` (a frozen figure
 *      is a diagram, an empty canvas is a bug),
 *   2. the first frame of the autonomous loop, and
 *   3. the shape of the static SVG placeholder, so the hero is never an empty
 *      rectangle while the animation chunk loads.
 *
 * Coordinates are normalized 0..1, y down, matching what MediaPipe emits.
 * Note the handedness: for a person facing the camera, their anatomical LEFT
 * appears at HIGHER x in the image. Getting this backwards is a subtle and
 * very persistent bug, because a symmetric standing pose looks fine either way
 * and only reveals itself once a limb moves.
 */

// prettier-ignore
const XY: number[] = [
  0.500, 0.092, // nose
  0.510, 0.083, // left_eye_inner
  0.517, 0.082, // left_eye
  0.524, 0.083, // left_eye_outer
  0.490, 0.083, // right_eye_inner
  0.483, 0.082, // right_eye
  0.476, 0.083, // right_eye_outer
  0.534, 0.090, // left_ear
  0.466, 0.090, // right_ear
  0.510, 0.106, // mouth_left
  0.490, 0.106, // mouth_right
  0.575, 0.190, // left_shoulder
  0.425, 0.190, // right_shoulder
  0.598, 0.330, // left_elbow
  0.402, 0.330, // right_elbow
  0.612, 0.462, // left_wrist
  0.388, 0.462, // right_wrist
  0.622, 0.492, // left_pinky
  0.378, 0.492, // right_pinky
  0.615, 0.497, // left_index
  0.385, 0.497, // right_index
  0.605, 0.487, // left_thumb
  0.395, 0.487, // right_thumb
  0.545, 0.478, // left_hip
  0.455, 0.478, // right_hip
  0.548, 0.702, // left_knee
  0.452, 0.702, // right_knee
  0.551, 0.915, // left_ankle
  0.449, 0.915, // right_ankle
  0.552, 0.938, // left_heel
  0.448, 0.938, // right_heel
  0.566, 0.948, // left_foot_index
  0.434, 0.948, // right_foot_index
];

// prettier-ignore
const Z: number[] = [
  -0.12, -0.10, -0.10, -0.09, -0.10, -0.10, -0.09,  0.02,  0.02, -0.08, -0.08,
   0.00,  0.00, -0.02, -0.02, -0.05, -0.05, -0.06, -0.06, -0.07, -0.07, -0.06, -0.06,
   0.00,  0.00, -0.02, -0.02,  0.00,  0.00,  0.03,  0.03, -0.06, -0.06,
];

export function restPose(): Frame {
  const f = createFrame();
  f.xy.set(XY);
  f.z.set(Z);
  f.vis.fill(1);
  return f;
}

/** Written into an existing frame, so callers can avoid allocating per use. */
export function writeRestPose(f: Frame): void {
  f.xy.set(XY);
  f.z.set(Z);
  for (let i = 0; i < N; i++) f.vis[i] = 1;
}
