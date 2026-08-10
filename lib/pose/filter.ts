import { BONES, N, type Frame } from "@/lib/pose/skeleton";

/**
 * Making raw landmarks watchable.
 *
 * Two stages, in this order: a one-euro filter per coordinate, then a bone
 * length constraint across the skeleton. Both are small, and between them they
 * are most of the difference between "a pose demo" and "that is me".
 */

/* ========================================================================== */
/* One-euro filter                                                            */
/* ========================================================================== */

/**
 * Why one-euro and not an exponential moving average.
 *
 * An EMA has a single fixed alpha, so it has to choose: smooth enough to kill
 * the tremor a landmark shows while you stand still, or responsive enough that
 * a jab lands when you throw it. It cannot do both, and for a studio whose
 * whole claim is measuring movement, a punch that arrives late is the worse
 * failure of the two.
 *
 * One-euro varies its cutoff with speed. Slow movement gets heavy smoothing,
 * fast movement gets almost none, so rest is steady and strikes are sharp.
 *
 * DO THE UNITS BEFORE TOUCHING beta. This is where the lag came from.
 *
 * The cutoff is `minCutoff + beta * |speed|`, and speed here is in NORMALIZED
 * units per second, because the landmarks are 0..1 across the frame. A hand
 * crossing the whole frame in half a second moves at about 2 units/s. A hand
 * that is merely gesturing is well under 1. So for the speed term to be worth
 * anything, beta has to be large enough that multiplying it by a number around
 * 1 to 3 moves the cutoff by WHOLE HERTZ.
 *
 * The value shipped first was 0.007, which is the figure the one-euro paper
 * quotes for input measured in PIXELS, where speeds run to hundreds. At 0..1 it
 * is roughly 100x too small: a full-speed jab raised the cutoff from 1.0 Hz to
 * 1.014 Hz. Speed adaptation was therefore not merely weak, it was absent, and
 * the filter was a fixed 1 Hz low-pass on every landmark, which is about 170 ms
 * of lag on everything. That is the whole "SUPER LAGGY" complaint in one
 * constant, and no amount of render work could have hidden it.
 *
 *   minCutoff 1.7 Hz  smoothing at rest (~95 ms). Lower is calmer and laggier.
 *   beta      0.5     a 2 units/s hand now asks for 2.7 Hz, a fast one for 3+.
 *   dCutoff   1.0 Hz  smoothing of the speed estimate itself. Its job is to
 *                     keep a single noisy sample from spiking the cutoff, so it
 *                     stays slow on purpose.
 */
export type OneEuroParams = { minCutoff: number; beta: number; dCutoff: number };

export const DEFAULT_ONE_EURO: OneEuroParams = {
  minCutoff: 1.7,
  beta: 0.5,
  dCutoff: 1.0,
};

const TWO_PI = Math.PI * 2;

/** Smoothing factor for a cutoff frequency at a given timestep. */
function alpha(cutoff: number, dt: number): number {
  const tau = 1 / (TWO_PI * cutoff);
  return 1 / (1 + tau / dt);
}

export function createPoseFilter(params: OneEuroParams = DEFAULT_ONE_EURO) {
  // Three channels per landmark: x, y, z. Flat arrays, no allocation per frame.
  const CH = N * 3;
  const xPrev = new Float32Array(CH);
  const dxPrev = new Float32Array(CH);
  let primed = false;

  return {
    reset() {
      primed = false;
      xPrev.fill(0);
      dxPrev.fill(0);
    },

    /**
     * Filters `frame` in place.
     *
     * `dt` MUST be the real interval between the two DETECTIONS, in seconds.
     * The engine measures it as the gap between `performance.now()` at the
     * previous accepted detection and at this one, which is deliberately not
     * the video's media time: media time is the interval between camera FRAMES,
     * and inference does not run on every frame. Assuming a constant 1/30 is
     * the classic one-euro bug: both the webcam's frame rate (light, load) and
     * our own detection rate (the frame divisor, the watchdog's step-down)
     * genuinely vary, so a fixed dt makes the filter behave differently on
     * every machine and differently in a bright room than a dim one.
     */
    apply(frame: Frame, dt: number) {
      if (dt <= 0) return;

      if (!primed) {
        for (let i = 0; i < N; i++) {
          xPrev[i * 3] = frame.xy[i * 2];
          xPrev[i * 3 + 1] = frame.xy[i * 2 + 1];
          xPrev[i * 3 + 2] = frame.z[i];
        }
        primed = true;
        return;
      }

      const aD = alpha(params.dCutoff, dt);

      for (let i = 0; i < N; i++) {
        // A landmark the model cannot see reports a confident-looking
        // position that is mostly noise. Holding the last filtered value and
        // letting the renderer fade the limb is what stops the arm from
        // flailing off screen, which is the single most recognisable artifact
        // in browser pose demos.
        const visible = frame.vis[i] >= 0.5;

        for (let c = 0; c < 3; c++) {
          const k = i * 3 + c;
          const raw = c === 2 ? frame.z[i] : frame.xy[i * 2 + c];

          if (!visible) {
            if (c === 2) frame.z[i] = xPrev[k];
            else frame.xy[i * 2 + c] = xPrev[k];
            continue;
          }

          const dx = (raw - xPrev[k]) / dt;
          const dxHat = dxPrev[k] + aD * (dx - dxPrev[k]);
          dxPrev[k] = dxHat;

          const cutoff = params.minCutoff + params.beta * Math.abs(dxHat);
          const a = alpha(cutoff, dt);
          const hat = xPrev[k] + a * (raw - xPrev[k]);
          xPrev[k] = hat;

          if (c === 2) frame.z[i] = hat;
          else frame.xy[i * 2 + c] = hat;
        }
      }
    },
  };
}

/* ========================================================================== */
/* Bone length constraint                                                     */
/* ========================================================================== */

/**
 * Bones do not change length. The model does not know that.
 *
 * Every few seconds a landmark jumps, and for two or three frames a forearm is
 * twice its real length or a shin folds through a knee. Each glitch lasts under
 * 100ms, which is exactly long enough to notice and not long enough to explain.
 *
 * This learns each bone's length from the first couple of seconds, then pulls
 * any distal joint that has drifted more than a tolerance back along its own
 * bone. Two passes, because fixing a shoulder moves the elbow that the forearm
 * was measured against.
 */
export function createBoneConstraint({
  learnFrames = 60,
  tolerance = 0.25,
  passes = 2,
} = {}) {
  const samples: number[][] = BONES.map(() => []);
  const rest = new Float32Array(BONES.length);
  let learned = 0;

  const lengthOf = (f: Frame, a: number, b: number) =>
    Math.hypot(f.xy[a * 2] - f.xy[b * 2], f.xy[a * 2 + 1] - f.xy[b * 2 + 1]);

  return {
    reset() {
      learned = 0;
      samples.forEach((s) => (s.length = 0));
      rest.fill(0);
    },

    get ready() {
      return learned >= learnFrames;
    },

    apply(frame: Frame) {
      if (learned < learnFrames) {
        // Median rather than mean: a single frame with a landmark thrown
        // across the room would drag a mean permanently, and the whole point
        // is to learn the length from the frames that are correct.
        for (let i = 0; i < BONES.length; i++) {
          const [a, b] = BONES[i];
          if (frame.vis[a] >= 0.5 && frame.vis[b] >= 0.5) samples[i].push(lengthOf(frame, a, b));
        }
        learned++;
        if (learned === learnFrames) {
          for (let i = 0; i < BONES.length; i++) {
            const s = samples[i].slice().sort((x, y) => x - y);
            rest[i] = s.length ? s[Math.floor(s.length / 2)] : 0;
          }
        }
        return;
      }

      for (let pass = 0; pass < passes; pass++) {
        for (let i = 0; i < BONES.length; i++) {
          const target = rest[i];
          if (!target) continue;
          const [a, b] = BONES[i];
          if (frame.vis[a] < 0.5 || frame.vis[b] < 0.5) continue;

          const ax = frame.xy[a * 2];
          const ay = frame.xy[a * 2 + 1];
          const bx = frame.xy[b * 2];
          const by = frame.xy[b * 2 + 1];
          const dx = bx - ax;
          const dy = by - ay;
          const len = Math.hypot(dx, dy);
          if (len < 1e-5) continue;

          const ratio = len / target;
          if (Math.abs(ratio - 1) <= tolerance) continue;

          // Move the distal joint only. The proximal one is closer to the
          // torso and is generally the better-tracked of the two.
          const scale = target / len;
          frame.xy[b * 2] = ax + dx * scale;
          frame.xy[b * 2 + 1] = ay + dy * scale;
        }
      }
    },
  };
}

/* ========================================================================== */
/* Interpolation                                                              */
/* ========================================================================== */

/**
 * Renders at display rate between inference results.
 *
 * Inference runs at 24fps at best. Drawing only when a new result arrives makes
 * the figure judder in a way everyone recognises as "webcam demo", and no
 * amount of filtering fixes it, because the problem is the frame rate rather
 * than the data. Holding the last two results and drawing an interpolated frame
 * every display frame is worth more visually than any smoothing parameter.
 */
export function createInterpolator() {
  return {
    /** Writes the blend of `prev` and `next` at `t` into `out`. */
    at(prev: Frame, next: Frame, t: number, out: Frame) {
      const k = Math.max(0, Math.min(1, t));
      for (let i = 0; i < N * 2; i++) out.xy[i] = prev.xy[i] + (next.xy[i] - prev.xy[i]) * k;
      for (let i = 0; i < N; i++) {
        out.z[i] = prev.z[i] + (next.z[i] - prev.z[i]) * k;
        out.vis[i] = prev.vis[i] + (next.vis[i] - prev.vis[i]) * k;
      }
    },
  };
}
