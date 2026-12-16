/*
  THE BLOCK LETTERS (Kai, 2026-12-15: "fix all these letters, how they're
  changing shape ... make all the letters symmetrical ... Perfectly built").

  Every word the canvases draw (the three opening words, the section titles
  and KELLERT) is set in this hand built alphabet and in nothing else. It
  replaces the Archivo masks, which were a font rasterised onto about six rows
  of cells: at that size no two widths rounded a curve the same way, so the
  letters came out lopsided, and the piece inside each cell was picked by a
  hash, so a stroke was a noisy mix of squares, split squares and bars.

  Here a letter is drawn once, by hand, on a module grid, and a module is one
  piece of the KL mark: its square, or one of its right triangles. Nothing is
  sampled, thresholded or chosen at random, so a letter is the same pieces at
  every size and every instance of it is identical.

  THE GRID. Every letter is CAP (5) modules tall and every stroke is one
  module thick. Most letters are 5 wide; E and L are 4, I is 1, and M and N
  are 6, because a one module diagonal only crosses a letter cleanly, and
  lands on the centre, when the counter between the stems is 4 wide. Letters
  sit TRACK (1) module apart and a word space is SPACE (3) modules.

  HOW TO READ A LETTER. One character per module:
    .  empty
    #  the square
    F  triangle filling the top left corner      (the right angle is where
    7  triangle filling the top right corner      the letter shape puts it:
    L  triangle filling the bottom left corner    F top left, 7 top right,
    J  triangle filling the bottom right corner   L bottom left, J bottom right)

  Triangles do two jobs. One alone chamfers the outer corner of a round letter
  (O, S, C, D, B, P, R, U), as the mark's own corners are cut. Two side by
  side, 7 then L or J then F, make one module of a 45 degree stroke, which is
  how the diagonals of V, M, N, K, A, Y and the R's leg run clean.

  SYMMETRY, module for module, with each triangle mirrored to its twin:
    left to right   A H I M O T U V Y
    top to bottom   B C D E H I K O
    half turn       S N (and H, I, O)
  A triangle's twin is F with 7 and L with J left to right, F with L and 7
  with J top to bottom, F with J and 7 with L on a half turn. The site has no
  test runner, so a letter edited here has to be checked against those lists
  again before it ships.

  No imports, on purpose: both canvases are lazy and this stays out of the
  entry bundle, and a plain script can load the file to check it.
*/

/** Modules of cap height, the same for every letter. */
export const CAP = 5;
/** Modules between two letters of a word. */
export const TRACK = 1;
/** Modules of a word space, in place of the tracking. */
export const SPACE = 3;

export const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: [
    ".J#L.",
    "JF.7L",
    "#...#",
    "#####",
    "#...#",
  ],
  B: [
    "####L",
    "#...#",
    "####.",
    "#...#",
    "####F",
  ],
  C: [
    "J####",
    "#....",
    "#....",
    "#....",
    "7####",
  ],
  D: [
    "####L",
    "#...#",
    "#...#",
    "#...#",
    "####F",
  ],
  E: [
    "####",
    "#...",
    "###.",
    "#...",
    "####",
  ],
  H: [
    "#...#",
    "#...#",
    "#####",
    "#...#",
    "#...#",
  ],
  I: [
    "#",
    "#",
    "#",
    "#",
    "#",
  ],
  K: [
    "#..JF",
    "#.JF.",
    "###..",
    "#.7L.",
    "#..7L",
  ],
  L: [
    "#...",
    "#...",
    "#...",
    "#...",
    "####",
  ],
  M: [
    "#L..J#",
    "#7LJF#",
    "#.7F.#",
    "#....#",
    "#....#",
  ],
  N: [
    "#L...#",
    "#7L..#",
    "#.7L.#",
    "#..7L#",
    "#...7#",
  ],
  O: [
    "J###L",
    "#...#",
    "#...#",
    "#...#",
    "7###F",
  ],
  P: [
    "####L",
    "#...#",
    "####F",
    "#....",
    "#....",
  ],
  R: [
    "####L",
    "#...#",
    "####F",
    "#.7L.",
    "#..7L",
  ],
  S: [
    "J####",
    "#....",
    "7###L",
    "....#",
    "####F",
  ],
  T: [
    "#####",
    "..#..",
    "..#..",
    "..#..",
    "..#..",
  ],
  U: [
    "#...#",
    "#...#",
    "#...#",
    "#...#",
    "7###F",
  ],
  V: [
    "#...#",
    "#...#",
    "#...#",
    "7L.JF",
    ".7#F.",
  ],
  Y: [
    "#...#",
    "7L.JF",
    ".7#F.",
    "..#..",
    "..#..",
  ],
};

/** The piece a module character draws: an index into SHAPES (lib/logo-shapes.ts). */
export const PIECE_OF: Readonly<Record<string, number>> = { "#": 0, F: 1, "7": 2, L: 3, J: 4 };

export type WordLayout = {
  /** Width and height of the word in modules. */
  cols: number;
  rows: number;
  /** One entry per piece: its module column, row and piece kind. */
  gx: number[];
  gy: number[];
  kind: number[];
  /** Each letter's first column and width, in order. Spaces are left out. */
  letters: { char: string; at: number; cols: number }[];
};

/**
 * Set a word in the block letters. Case does not matter; a character the
 * alphabet does not have is skipped, so a new title with a new letter shows a
 * hole and not a crash, and the letter gets drawn above.
 */
export function layoutWord(text: string): WordLayout {
  const out: WordLayout = { cols: 0, rows: CAP, gx: [], gy: [], kind: [], letters: [] };
  let at = 0;
  let gap = 0;
  for (const char of text.toUpperCase()) {
    if (char === " ") {
      gap = SPACE;
      continue;
    }
    const rows = LETTERS[char];
    if (!rows) continue;
    at += gap;
    const w = rows[0].length;
    for (let r = 0; r < CAP; r++) {
      for (let c = 0; c < w; c++) {
        const k = PIECE_OF[rows[r][c]];
        if (k === undefined) continue;
        out.gx.push(at + c);
        out.gy.push(r);
        out.kind.push(k);
      }
    }
    out.letters.push({ char, at, cols: w });
    at += w;
    out.cols = at;
    gap = TRACK;
  }
  return out;
}
