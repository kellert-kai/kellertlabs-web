/**
 * The lazy side, in one module.
 *
 * Every lazy() in mount.tsx imports THIS specifier, which is what makes the
 * four vignettes one chunk instead of four. Anything heavy the vignettes need,
 * the ticker, the canvas glue, the rig and the 23 keyframes, hangs off here and
 * therefore lands on the far side of that boundary.
 *
 * Nothing in the entry may import this file eagerly. `scripts/assert-no-
 * mediapipe-in-entry.mjs` fails the build if the rig's marker properties turn
 * up in an initial chunk, which is what a stray static import would look like.
 */

export { MissionVignette } from "./mission-vignette";
export { HealthVignette } from "./health-vignette";
export { FitnessVignette } from "./fitness-vignette";
export { MmaVignette } from "./mma-vignette";
