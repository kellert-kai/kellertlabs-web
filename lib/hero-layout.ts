/**
 * The hero figure's box, shared by the canvas, the lazy placeholder and the
 * server-rendered SVG so the three cannot drift apart. They are three different
 * files rendering into the same hole in the layout, and when they disagree the
 * symptom is a layout shift on hydration, which is the one thing the lazy
 * boundary exists to prevent.
 *
 * Below lg the hero is a single stacked column and the figure is an ordinary
 * block in it, capped so the headline, the figure and the camera button all fit
 * inside one viewport. A taller figure looks better in isolation and pushes the
 * button below the fold, which buries the only interaction on the page.
 *
 * From lg the figure takes its own column, and its HEIGHT IS DELIBERATELY ZERO.
 * The left column is two grid rows, headline then controls, and `content-center`
 * on the section packs them so the button sits under the headline rather than
 * drifting to the floor of a stretched row. A figure that actually occupied the
 * rows it spans would prise them apart again, because a grid item taller than
 * its spanned tracks grows them. Zero height contributes nothing to track
 * sizing, `self-center` parks it on the vertical middle of the two rows, and
 * FIGURE_FILL hangs the canvas symmetrically off that line.
 */
export const FIGURE_BOX =
  "pointer-events-none relative h-[min(42svh,420px)] w-full " +
  "lg:col-start-8 lg:col-span-5 lg:row-start-1 lg:row-span-2 lg:h-0 lg:self-center";

/**
 * Fills FIGURE_BOX. Past lg the box has no height, so the canvas is hung 38svh
 * above and below it: 76svh of figure, centred on the same line as the headline
 * and the button beside it.
 *
 * The height is stated rather than left to `auto` between the two insets. Both
 * things that use this class, a `<canvas>` and an `<svg>`, are REPLACED
 * elements, so `height: auto` resolves to their intrinsic height and the box
 * becomes over-constrained: `bottom` is dropped and the figure renders at
 * whatever ratio the last bitmap happened to have. It measured 261px tall
 * instead of 684 before this was pinned.
 */
export const FIGURE_FILL =
  "absolute inset-0 h-full w-full lg:inset-y-[-38svh] lg:h-[76svh]";
