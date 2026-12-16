/*
  THE LOGO'S SHAPES, NOT DOTS (Kai, 2026-12-15: "Instead of made out of dots
  can we make it out of the shapes of logo tightly packed", then "Do this for
  these words as well" for MOTIVATION, DISCIPLINE and OBSESSION).

  Every module of a block letter (lib/block-font.ts) is one piece cut from the
  KL mark's vocabulary: its square, or its right triangle in one of four
  turns. The strike through the opening words is the mark's bar, one length
  per module.

  WHICH piece is never decided here. It used to be: a full cell drew a square,
  a split square or a pair of bars by its hash, and a stroke came out as a
  noisy mix of all three (Kai, the same day: "Perfectly built"). Now the
  letter says which piece each module is, and this file only knows how to draw
  it.

  Shared by the titles and KELLERT (components/wordmark-canvas.tsx) and the
  opening words (components/words-canvas.tsx). Both are lazy, so none of this
  is in the entry bundle.
*/

/** The gap between neighbouring pieces, as a fraction of the module. */
export const GAP = 0.14;
const A = GAP / 2;
const Z = 1 - GAP / 2;

/** Piece kinds. The first five are the block letters' (PIECE_OF there). */
export const SQUARE = 0;
export const BAR = 5;

/**
 * Each piece is one polygon in unit module coordinates, x then y. A
 * triangle's long side runs corner to corner of the module, so two of them
 * side by side make one straight 45 degree stroke.
 */
export const SHAPES: readonly (readonly number[])[] = [
  /* 0 square */ [A, A, Z, A, Z, Z, A, Z],
  /* 1 triangle filling the top left */ [A, A, Z, A, A, Z],
  /* 2 triangle filling the top right */ [A, A, Z, A, Z, Z],
  /* 3 triangle filling the bottom left */ [A, A, Z, Z, A, Z],
  /* 4 triangle filling the bottom right */ [Z, A, Z, Z, A, Z],
  /* 5 lying bar through the middle, the strike: the full module wide, so
     at rest the strike reads as one solid line (Kai's phone, 2026-12-15) */ [0, 0.3, 1, 0.3, 1, 0.7, 0, 0.7],
];

/** A stable hash of an integer, 32 bits, well mixed in every bit. */
export function hash32(n: number): number {
  let h = n | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The same hash as a number from 0 up to, never reaching, 1. */
export const hash01 = (n: number) => hash32(n) / 4294967296;

type Path = Pick<CanvasRenderingContext2D, "moveTo" | "lineTo" | "closePath">;

/** Add a piece to the current path, its module's top left at (x, y), `size` square. */
export function tracePiece(c: Path, kind: number, x: number, y: number, size: number) {
  const p = SHAPES[kind];
  c.moveTo(x + p[0] * size, y + p[1] * size);
  for (let j = 2; j < p.length; j += 2) c.lineTo(x + p[j] * size, y + p[j + 1] * size);
  c.closePath();
}

/** Add a piece turned by `turn` radians about its module's centre (cx, cy). */
export function tracePieceTurned(c: Path, kind: number, cx: number, cy: number, size: number, turn: number) {
  const cs = Math.cos(turn) * size;
  const sn = Math.sin(turn) * size;
  const p = SHAPES[kind];
  for (let j = 0; j < p.length; j += 2) {
    const u = p[j] - 0.5;
    const v = p[j + 1] - 0.5;
    const X = cx + u * cs - v * sn;
    const Y = cy + u * sn + v * cs;
    if (j) c.lineTo(X, Y);
    else c.moveTo(X, Y);
  }
  c.closePath();
}
