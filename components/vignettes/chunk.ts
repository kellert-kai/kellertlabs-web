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

/* Not a vignette: the specimen plate's scroll-linked arrival. It rides this
   chunk rather than one of its own because it needs the same ticker the
   vignettes need, and because the vignettes above the plate have already
   fetched this file by the time a reader gets there. A second specifier would
   be a second round trip for a few hundred bytes. */
export { PlateArrival } from "./arrival";

/* Also not a vignette: the register's horizontal rail. Same reasoning as the
   arrival above, and one more besides. The rail drives four panels that CONTAIN
   three of these vignettes, so a reader who has the rail has the vignettes by
   definition, and splitting them apart would only guarantee two round trips
   where one will do. */
export { RailDriver } from "./rail";
