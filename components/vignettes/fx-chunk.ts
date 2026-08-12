/**
 * The lazy side of the two page-wide effects, in one module.
 *
 * Both lazy() calls in page-fx-mount.tsx import THIS specifier, which is what
 * makes the traveller and the click marks one chunk instead of two. Everything
 * heavy either of them needs, the ticker, the renderer, the rig and the
 * keyframes, hangs off here and therefore lands on the far side of the
 * boundary.
 *
 * Deliberately NOT `./chunk`. That barrel is the four section vignettes plus
 * the plate arrival and the register rail, all of which are page-specific;
 * these two are mounted from the root layout and run on every route. Sharing a
 * barrel would mean the privacy page fetches four vignettes it will never
 * render. The rig and the renderer are shared modules, so a reader who lands on
 * the home page still downloads them once and not twice.
 *
 * Nothing in the entry may import this file eagerly. `scripts/assert-no-
 * mediapipe-in-entry.mjs` fails the build if the rig's marker properties turn
 * up in an initial chunk, which is what a stray static import would look like.
 */

export { Traveler } from "./traveler";
export { ClickMarks } from "./click-marks";
