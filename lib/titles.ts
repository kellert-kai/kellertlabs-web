/**
 * The section titles drawn in the KELLERT wordmark's style (Kai, 2026-12-09:
 * every title the same design as the word Kellert), by the wordmark's own
 * renderer, components/wordmark-canvas.tsx.
 *
 * Only the words live here. Their letters are the block alphabet in
 * lib/block-font.ts, so a new title is a new line, as long as that file has
 * every letter it uses. They used to be masks baked from the display face,
 * one per title; those went on 2026-12-15 with the masks of the opening
 * words.
 */

export const TITLES = {
  products: { word: "PRODUCTS" },
  library: { word: "THE LIBRARY" },
  story: { word: "OUR STORY" },
} as const;

export type TitleName = keyof typeof TITLES;
