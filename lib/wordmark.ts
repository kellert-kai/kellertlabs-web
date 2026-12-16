/**
 * The closing KELLERT wordmark.
 *
 * Only the word lives here. It is drawn from the block alphabet in
 * lib/block-font.ts by components/wordmark-canvas.tsx, the same letters as
 * the opening words and the section titles (Kai, 2026-12-15).
 *
 * Until then this file held the word baked from the display face as a 333 by
 * 44 bitmask, because canvas cannot render Archivo's expanded width axis
 * (measured 2026-09-03: ctx.font ignores wdth and sets the word 13% narrow,
 * with nothing erroring). That is still true, and it is one more reason the
 * canvases draw their own letters and never canvas text.
 */

export const WORDMARK = { word: "KELLERT" } as const;
