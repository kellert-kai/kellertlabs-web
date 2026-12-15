/**
 * The page's one timeline, in units of scroll progress through the track
 * (0 at the top, 1 when the stage unpins). Every visual on the page is a pure
 * function of this number, and the numbers exist here once so the scroll
 * script and the canvas cannot disagree about when a word goes.
 *
 *   hold    all three words resting
 *   word1   MOTIVATION comes apart: its pieces leave one by one and fade
 *   word2   DISCIPLINE, the same
 *   zoom    OBSESSION expands until ONE SQUARE of the middle S's middle
 *           stroke covers the screen
 *   white   the palette goes graphite to chalk under it, so the unpin lands
 *           on a page the same colour as the letter that consumed the screen.
 *           It starts exactly where the zoom finishes: the square reaches the
 *           last edge of the screen just before 0.75 (the scale is solved
 *           with a 4% margin in components/words-canvas.tsx), and until then
 *           the gaps round it are still in view. Any earlier and the chalk
 *           letter would dissolve into a chalk page before it had filled it.
 *
 * Shortened 2026-09-09 at Kai's call, with the track cut from 500svh to
 * 360svh in the same pass, so both the disappearing words and the zoom take
 * appreciably less scrolling than the numbers alone suggest.
 */
export const TIMELINE = {
  hold: [0, 0.05],
  word1: [0.05, 0.26],
  word2: [0.24, 0.45],
  zoom: [0.47, 0.75],
  white: [0.75, 0.9],
} as const;

export type Range = readonly [number, number];

/** 0 before `a`, 1 after `b`, linear between. */
export function slice(p: number, [a, b]: Range): number {
  return Math.min(1, Math.max(0, (p - a) / (b - a)));
}

/** The event the scroll script dispatches on window with `detail` = progress. */
export const PROGRESS_EVENT = "kl:progress";
