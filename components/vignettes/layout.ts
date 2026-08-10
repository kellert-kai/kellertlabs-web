/**
 * The vignette box, shared by the canvas and its server-rendered twin.
 *
 * These are here rather than inlined in each file for one reason: the twin and
 * the canvas occupy the same hole in the layout, and when they disagree the
 * symptom is a layout shift the moment the lazy chunk arrives. That is the one
 * thing the lazy boundary exists to prevent. Same class strings, same box, no
 * shift. The hero pays for this lesson already, in lib/hero-layout.ts.
 *
 * Plain strings and one type, no runtime imports, so this file is free to be
 * pulled into the server twin, the lazy chunk, or both.
 */

/** The four canvas vignettes. One switch in mount.tsx maps these to components. */
export type VignetteKind = "mission" | "health" | "fitness" | "mma";

/**
 * The figure's box. Square by default because that is the shape the renderer's
 * fit transform is happiest in, and because a vignette sits in a column beside
 * body copy rather than in a hero. A caller can override per section.
 */
export const VIGNETTE_BOX = "relative aspect-square w-full";

/**
 * The row under the figure: the toggle button, if the vignette has one, and the
 * readout. `min-h` is load-bearing. The twin has no button and the canvas
 * version does, so without a floor the row changes height at swap-in and the
 * copy below it jumps.
 */
export const VIGNETTE_FOOT =
  "mt-5 flex min-h-[2.5rem] flex-wrap items-center gap-x-5 gap-y-3";

/**
 * The readout slot. Mono, because everything printed here is measured off the
 * rendered frames rather than written down. A vignette that cannot say
 * something checkable does not get to fill this.
 */
export const VIGNETTE_READOUT = "type-data text-chalk-3";

/**
 * The toggle. A real button in label type, hairline only: the two filled
 * buttons on this site belong to the camera, which is the one thing worth
 * shouting about.
 */
const BUTTON_BASE =
  "type-ledger rounded-[2px] border px-4 py-2 transition-colors duration-200";
export const VIGNETTE_BUTTON_OFF = `${BUTTON_BASE} border-line text-chalk-3 hover:border-line-lit hover:text-chalk`;
export const VIGNETTE_BUTTON_ON = `${BUTTON_BASE} border-chalk text-chalk`;
