/*
  THE LOGO'S SHAPES, NOT DOTS (Kai, 2026-12-15: "Instead of made out of dots
  can we make it out of the shapes of logo tightly packed", then "Do this for
  these words as well" for MOTIVATION, DISCIPLINE and OBSESSION).

  Every cell of a dot word is one piece cut from the KL mark's vocabulary: its
  square, its right triangles and its bars. A cell is read as four quarters of
  the mask:
  - all four inked: a solid piece, chosen by the cell's hash from the square,
    a square split into two triangles (either diagonal), or two bars (either
    way), so a stroke reads as the mark's blocks packed tight;
  - three inked: the right triangle that fills them, which is what lets a
    diagonal like the K's run clean instead of stepping;
  - two side by side: a half bar; two corner to corner: a triangle;
  - one: the mark's small square in that quarter.

  Shared by the titles and KELLERT (components/wordmark-canvas.tsx) and the
  opening words (components/words-canvas.tsx). Both are lazy, so none of this
  is in the entry bundle.
*/

/** The gap between neighbouring pieces, as a fraction of the cell. */
const GAP = 0.14;
const A = GAP / 2;
const Z = 1 - GAP / 2;
const M0 = 0.5 - GAP / 4;
const M1 = 0.5 + GAP / 4;

/** Each piece is a list of polygons in unit cell coordinates, x then y. */
export const SHAPES: readonly (readonly (readonly number[])[])[] = [
  /* 0 square */ [[A, A, Z, A, Z, Z, A, Z]],
  /* 1 split, falling diagonal */ [[A, A, Z, A, A, Z], [Z, A + GAP, Z, Z, A + GAP, Z]],
  /* 2 split, rising diagonal */ [[A, A, Z, A, Z, Z], [A, A + GAP, A, Z, Z - GAP, Z]],
  /* 3 two upright bars */ [[A, A, M0, A, M0, Z, A, Z], [M1, A, Z, A, Z, Z, M1, Z]],
  /* 4 two lying bars */ [[A, A, Z, A, Z, M0, A, M0], [A, M1, Z, M1, Z, Z, A, Z]],
  /* 5..8 triangle missing the top left, top right, bottom left, bottom right */
  [[Z, A, Z, Z, A, Z]],
  [[A, A, A, Z, Z, Z]],
  [[A, A, Z, A, Z, Z]],
  [[A, A, Z, A, A, Z]],
  /* 9..12 half bar: left, right, top, bottom */
  [[A, A, M0, A, M0, Z, A, Z]],
  [[M1, A, Z, A, Z, Z, M1, Z]],
  [[A, A, Z, A, Z, M0, A, M0]],
  [[A, M1, Z, M1, Z, Z, A, Z]],
  /* 13..14 corner to corner: the triangle over that diagonal */
  [[A, A, Z, A, Z, Z]],
  [[Z, A, Z, Z, A, Z]],
  /* 15..18 the small square in one quarter: top left, top right, bottom left, bottom right */
  [[A, A, M0, A, M0, M0, A, M0]],
  [[M1, A, Z, A, Z, M0, M1, M0]],
  [[A, M1, M0, M1, M0, Z, A, Z]],
  [[M1, M1, Z, M1, Z, Z, M1, Z]],
];

/** A cell's hash, 0 to 1023, so its piece is the same on every visit. */
export function shapeHash(i: number): number {
  let h = (i * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = (h * 2246822519) >>> 0;
  return (h >>> 9) & 1023;
}

/** The piece for a cell from which of its quarters are inked; -1 for none. */
export function pieceFor(tl: boolean, tr: boolean, bl: boolean, br: boolean, seed: number): number {
  const n = +tl + +tr + +bl + +br;
  if (n === 4) return [0, 0, 1, 2, 3, 4][shapeHash(seed) % 6];
  if (n === 3) return !tl ? 5 : !tr ? 6 : !bl ? 7 : 8;
  if (n === 2) {
    if (tl && bl) return 9;
    if (tr && br) return 10;
    if (tl && tr) return 11;
    if (bl && br) return 12;
    return tl ? 13 : 14;
  }
  if (n === 1) return tl ? 15 : tr ? 16 : bl ? 17 : 18;
  return -1;
}

/** A solid piece for a cell known to be full, such as the strike's. */
export const solidPiece = (seed: number) => pieceFor(true, true, true, true, seed);

type Path = Pick<CanvasRenderingContext2D, "moveTo" | "lineTo" | "closePath">;

/** Add a piece to the current path, its cell's top left at (x, y), w by h. */
export function tracePiece(c: Path, kind: number, x: number, y: number, w: number, h = w) {
  for (const p of SHAPES[kind]) {
    c.moveTo(x + p[0] * w, y + p[1] * h);
    for (let j = 2; j < p.length; j += 2) c.lineTo(x + p[j] * w, y + p[j + 1] * h);
    c.closePath();
  }
}

/** Add a piece turned by `turn` radians about its centre (cx, cy). */
export function tracePieceTurned(c: Path, kind: number, cx: number, cy: number, size: number, turn: number) {
  const cs = Math.cos(turn) * size;
  const sn = Math.sin(turn) * size;
  for (const p of SHAPES[kind]) {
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
}
