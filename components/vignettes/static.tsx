import { PoseSvg } from "@/components/pose-svg";
import { DURATIONS, SEGMENTS } from "@/lib/pose/autonomous-keyframes";
import { createAutonomousPlayer } from "@/lib/pose/autonomous";
import { createFrame } from "@/lib/pose/skeleton";

import {
  VIGNETTE_BOX,
  VIGNETTE_FOOT,
  VIGNETTE_READOUT,
  type VignetteKind,
} from "./layout";

/**
 * The vignette a visitor sees under reduced motion, with JavaScript off, and
 * for the moments before the lazy chunk lands.
 *
 * A Server Component, deliberately, and this is the trap the sibling file
 * vision-static.tsx records at its top: rendering it from inside the client
 * switch pulled the rig, the keyframes and the SVG figure into the initial
 * bundle and blew the JS budget by 11 KB. Rendered on the server and passed
 * down as a prop, all of it stays server side and the client ships the switch
 * alone. Which means the rig import below costs zero client bytes, and the
 * build gate now checks that claim by name.
 *
 * Each kind gets ONE characteristic pose out of its own segment, not a neutral
 * stand. A figure standing still reads as an animation that failed to start,
 * which is the wrong impression to give the visitor who explicitly asked for no
 * animation.
 */

/** Cumulative loop time at the start of keyframe k. Mirrors the private helper
 *  in autonomous-keyframes.ts, which is not exported. */
const at = (k: number) => DURATIONS.slice(0, k).reduce((a, b) => a + b, 0);

/** Where keyframe k sits inside its segment, 0..1. */
const uAt = (name: keyof typeof SEGMENTS, k: number) =>
  (at(k) - SEGMENTS[name].start) / SEGMENTS[name].span;

/**
 * Keyframe indices into KEYFRAMES, named so a reorder there shows up as a wrong
 * NAME here rather than a silently wrong pose. See autonomous-keyframes.ts.
 */
const SQUAT_BOTTOM = 5; // rootY 0.60, the deepest frame of the squat
const PRESS_DESCENDING = 11; // arms up and out, the widest readable moment of the press
const LUNGE_DEPTH = 14; // weight fully committed across the frame
const JAB_EXTENSION = 19; // lead arm at 0.42 length with a hard negative z

/**
 * What the readout line says under the still figure. Each string is TRUE of the
 * pose the twin displays, measured from the rig by the live vignettes' own
 * instruments, not invented for the caption:
 *
 *   mission  the ledger before any scrubbing has happened (it resets on entry)
 *   health   the lunge-depth frame's real clean L/R divergence, measured 0.93%
 *   fitness  instrument state: no set runs in a still image
 *   mma      the extension frame: reach 0.79 of figure height at the measured
 *            impact time, 440 ms into the 980 ms segment
 *
 * These are constants of the committed keyframes. If the keyframes are retimed
 * or reposed, re-measure before trusting the captions (the live vignettes print
 * measured values, so a drift shows up as twin and canvas disagreeing).
 */
const STILL_READOUT: Record<VignetteKind, string> = {
  mission: "STEPS 0 · JOINTS MOVED 0 DEG",
  health: "L/R DELTA 0.9%",
  fitness: "SET IDLE · 0 REPS",
  mma: "SCRUB 440 MS · REACH 0.79 FIG · IMPACT 440 MS",
};

export function VignetteStatic({
  kind,
  readout,
  boxClassName = VIGNETTE_BOX,
}: {
  kind: VignetteKind;
  /** Overrides the placeholder. Should say what the moving version measures. */
  readout?: string;
  boxClassName?: string;
}) {
  const player = createAutonomousPlayer();
  const frame = createFrame();

  switch (kind) {
    case "mission":
      // The press, on the way down. The mission vignette scrubs the whole
      // chain, so its still has to stand for all of it, and the press is both
      // the most frontal-plane readable moment in the chain and the one none of
      // the other three twins uses. The top of the press is deliberately not
      // used: arms fully overhead run past the top of PoseSvg's fixed viewBox.
      player.sample(at(PRESS_DESCENDING), frame);
      break;
    case "health":
      player.sampleSegment("lunge", uAt("lunge", LUNGE_DEPTH), frame);
      break;
    case "fitness":
      player.sampleSegment("squat", uAt("squat", SQUAT_BOTTOM), frame);
      break;
    case "mma":
      player.sampleSegment("jab", uAt("jab", JAB_EXTENSION), frame);
      break;
  }

  return (
    <>
      <div className={boxClassName}>
        <PoseSvg frame={frame} idPrefix={`vg-${kind}`} className="absolute inset-0 h-full w-full" />
      </div>

      {/* The same row the canvas version renders, at the same minimum height,
          so the swap from twin to canvas moves nothing. */}
      <div className={VIGNETTE_FOOT}>
        <span className={VIGNETTE_READOUT}>{readout ?? STILL_READOUT[kind]}</span>
      </div>
    </>
  );
}
