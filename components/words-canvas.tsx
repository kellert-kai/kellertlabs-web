"use client";

import { useEffect, useRef } from "react";

import { PROGRESS_EVENT, TIMELINE, slice } from "@/lib/timeline";
import { pieceFor, solidPiece, tracePiece, tracePieceTurned } from "@/lib/logo-shapes";
import { GLYPHS, GRID_ROWS, WORD_MASKS, unpackGlyph } from "@/lib/words";

/**
 * The three words as dot-matrix cells, moved by two causes and nothing else.
 *
 * THE SCROLL. MOTIVATION pixelates first: its cells scatter along a hashed
 * direction and fade, and the red strike through it scatters with it, because
 * the strike is cells too. DISCIPLINE does the same. OBSESSION then expands
 * about the deepest point of its middle S until that stroke is wider than the
 * screen, at which point the canvas is chalk, the same chalk the page
 * underneath is becoming, so the stage unpins onto a page the letter painted.
 *
 * THE POINTER. A cursor crossing the words pushes the cells it passes aside
 * and they spring back behind it, which is the recipe in
 * components/wordmark-canvas.tsx applied to three words instead of one. The
 * two causes compose: a cell's position is its home, plus the pointer's push,
 * plus the scroll's throw. During the zoom the push fades out, because a
 * letter the size of the screen has no cells left to disturb.
 *
 * Nothing loops on its own. The frame loop runs while the pointer is pushing
 * or the cells are springing back, and stops as soon as they are home; a
 * scroll schedules exactly one frame. An idle page holds no animation frame.
 *
 * WHY GLYPHS. A word is assembled here from shared per letter bitmaps at whole
 * cell offsets, never from a bitmap of the whole word. Both halves of that
 * matter: baking per glyph is what makes the two S's of OBSESSION the same S
 * (see scripts/make-word-masks.mjs), and coarsening per glyph from the
 * letter's own left edge is what keeps them the same S after the grid halves
 * for a narrow screen. Coarsening a whole word instead quantises each letter
 * against wherever it happens to sit in the word, which is how a stem picked
 * up a one cell jog and two identical letters came out unalike.
 *
 * Why masks and not canvas text: canvas cannot render Archivo's expanded
 * width axis (lib/wordmark.ts records the measurement).
 *
 * The real h1 stays in the document under this canvas and is hidden only once
 * the first paint has happened, so LCP, no-JS and screen readers all keep the
 * words as text.
 */
export function WordsCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const stage = canvas?.closest<HTMLElement>(".words");
    const h1 = stage?.querySelector<HTMLElement>("h1");
    if (!canvas || !stage || !h1) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const CHALK = "#ffffff";
    /** Rows between words. */
    const GAP_ROWS = 3;
    /** Below this the dots vanish into solid type, so the grid coarsens. */
    const MIN_CELL = 5.5;
    /*
      2026-12-15: every cell is now a piece of the KL mark (lib/logo-shapes.ts),
      and a triangle or a pair of bars needs about 5px to read as one, so the
      cell grew from 2.4px. The distances below that are counted in cells
      (the gap between words, the throw, the strike, the pointer's wake) were
      cut to match, so each stays about the size on screen it was.
    */
    /** How far a fully dispersed cell travels on the scroll, in cells. */
    const THROW = 18;
    /**
     * How much of a coarsened cell must be ink for it to light.
     *
     * The masks are baked at double the resolution ever displayed and the grid
     * coarsens in whole steps to keep a cell above MIN_CELL, so this threshold
     * is what decides whether the letterforms survive. It used to be "any
     * subcell is ink", which thickens a stroke by up to a whole cell on
     * whichever side happens to straddle the grid: an O came out with a five
     * cell left wall and a three cell top. Half is the neutral threshold and is
     * what the bake itself uses.
     */
    const COVERAGE = 0.5;
    /**
     * MOTIVATION and DISCIPLINE are struck through, and OBSESSION is not.
     * That is the page's whole argument in one mark, and it is the only colour
     * on the site: see DESIGN.md, Colour, which was amended for it rather than
     * quietly broken. It never meets the white page, because both words are
     * gone long before the palette turns.
     */
    const STRIKE = "#e8342a";
    /** Strike thickness and overhang, in cells. */
    const STRIKE_ROWS = 1;
    const STRIKE_OVER = 1;

    /*
      The pointer simulation, tuned on the wordmark and kept identical here so
      the two read as one gesture. RADIUS is in CELLS, so the field keeps its
      proportion to the words when the grid coarsens on a narrow screen. A
      parked cursor always reaches equilibrium however hard it pushes, because
      the falloff sends the force to zero at the rim while the spring's pull
      keeps growing, so the two always cross.
    */
    const RADIUS_CELLS = 12;
    const PUSH = 0.6;
    const SPRING = 0.055;
    const DAMP = 0.86;
    /** Sleep thresholds in CSS px: velocity per frame, and displacement. */
    const REST_V = 0.05;
    const REST_D = 0.15;
    /**
     * The zoom scale by which OBSESSION has become solid, its gaps closed and
     * the pointer's push gone. At 6x a 2.5px cell is 15px on screen.
     */
    const SOLID_AT = 3;

    /**
     * How SOLID the zoomed word is, 0 at rest to 1 at SOLID_AT, eased and
     * continuous in the scale. It drives two things that used to switch at a
     * threshold, and both switches read as a jump (Kai, 2026-09-19):
     *
     *   the GAP between cells. It used to be a dot size ramped against the
     *   zoom that was drawn at fractional offsets, so the gaps came out as a
     *   grey antialiased lattice (1 to 3 device px, measured) which vanished
     *   in ONE frame when the ramp reached 1 at z = 0.4. Now the gap keeps
     *   the resting sprite's own width in device pixels and fills in with
     *   ink as this rises.
     *
     *   the POINTER's displacement. The push used to run at full strength
     *   until 13x, and a cell pushed a few pixels at rest is magnified with
     *   everything else, so a zoomed letter showed a cluster of cells
     *   sticking out of its edge. Now the drawn offset and the push both fade
     *   by this, so displaced cells ease home on the scroll itself, whether
     *   or not the frame loop is running.
     */
    const solidity = (s: number) => {
      if (s <= 1) return 0;
      const t = Math.min(1, Math.log(s) / Math.log(SOLID_AT));
      return t * t * (3 - 2 * t);
    };

    /**
     * A grid of drawable cells in one colour. A word is one of these and so is
     * the strike through it, which is what makes the strike pixelate and
     * scatter exactly as the letters do rather than sit over them as a bar.
     */
    type Cells = {
      cols: number;
      rows: number;
      ink: Int32Array;
      /** Which logo piece each inked cell draws (lib/logo-shapes.ts). */
      kind: Uint8Array;
      /** Scroll throw: unit direction and per-cell weight. */
      tx: Float32Array;
      ty: Float32Array;
      tw: Float32Array;
      /** Pointer displacement and velocity. */
      ox: Float32Array;
      oy: Float32Array;
      vx: Float32Array;
      vy: Float32Array;
      /** Per-cell throw weight for the pointer, so the hole is never a circle. */
      jitter: Float32Array;
      x0: number;
      y0: number;
      colour: string;
      /** Column span of each letter, for the zoom anchor. Empty for a strike. */
      letters: [number, number][];
      /** Which glyph sits at which display column. Empty for a strike. */
      parts: { g: number; at: number }[];
      /** How far through its scatter, 0 to 1. Read by the paint AND the
          pointer, so the two cannot disagree about where a cell is. */
      scatter: number;
      /** The canvas scale it is drawn under, 1 for everything but the zoom. */
      zoom: number;
      cache: HTMLCanvasElement | null;
      /** Set by the simulation, so a paint never rescans every cell to ask. */
      bent: boolean;
    };

    const glyphs = GLYPHS.map((g) => ({ ...g, cells: unpackGlyph(g) }));
    const maxCols = Math.max(...WORD_MASKS.map((m) => m.cols));

    let words: Cells[] = [];
    /** One per word, or null where a word is not struck through. */
    let strikes: (Cells | null)[] = [];
    /** Everything the pointer can disturb, flat, so one pass covers it. */
    let sim: Cells[] = [];
    /** CSS px, derived from `cellDev` so it is exact in device pixels. */
    let cell = 0;
    /** The cell in whole device pixels. Everything crisp follows from this. */
    let cellDev = 1;
    /** Master cells per display cell. Fractional on purpose. */
    let step = 1;
    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    let ax = 0;
    let ay = 0;
    let scaleMax = 1;
    let p = 0;
    let raf = 0;
    /*
      Pointer in CLIENT space, null when it is not over the stage. Client
      rather than canvas space because the stage is sticky: it stays put while
      the page scrolls under a cursor that is not itself moving, and a
      canvas-space position captured at pointermove would go stale.
    */
    let cx: number | null = null;
    let cy: number | null = null;
    /** A finger is down on the stage (touch screens, since 2026-12-09). */
    let touching = false;

    const hash = (n: number) => {
      let h = (n * 2654435761) >>> 0;
      h ^= h >>> 15;
      h = (h * 2246822519) >>> 0;
      h ^= h >>> 13;
      return h;
    };

    const makeCells = (
      cols: number,
      rows: number,
      idx: number[],
      seed: number,
      colour: string,
      kinds?: number[],
    ): Cells => {
      const ink = Int32Array.from(idx);
      const n = ink.length;
      const c: Cells = {
        cols,
        rows,
        ink,
        kind: kinds ? Uint8Array.from(kinds) : Uint8Array.from(idx, (k) => solidPiece(k + seed)),
        tx: new Float32Array(n),
        ty: new Float32Array(n),
        tw: new Float32Array(n),
        ox: new Float32Array(n),
        oy: new Float32Array(n),
        vx: new Float32Array(n),
        vy: new Float32Array(n),
        jitter: new Float32Array(n),
        x0: 0,
        y0: 0,
        colour,
        letters: [],
        parts: [],
        scatter: 0,
        zoom: 1,
        cache: null,
        bent: false,
      };
      for (let i = 0; i < n; i++) {
        // A hash, not Math.random(): a cell behaves identically on every
        // resize and every visit, which is what makes the scroll reversible.
        const h = hash(ink[i] * 7 + seed);
        const angle = ((h & 0xffff) / 0xffff) * Math.PI * 2;
        c.tx[i] = Math.cos(angle);
        // Biased upward, so the words blow away rather than sink.
        c.ty[i] = Math.sin(angle) - 0.35;
        c.tw[i] = 0.4 + (((h >>> 16) & 0xffff) / 0xffff) * 0.9;
        c.jitter[i] = 0.55 + (((h >>> 9) & 1023) / 1023) * 0.9;
      }
      return c;
    };

    /**
     * One glyph coarsened by `step`, memoised because a word repeats letters
     * and the three words share most of the alphabet.
     *
     * The step is FRACTIONAL, and that is the point. An integer step forces
     * the cell to whatever the box width divides into, which is never a whole
     * number of device pixels, and a grid whose pitch is 5.09 device pixels
     * drops a pixel every eleventh column: measured at 1440, the gap between
     * dots ran 1,1,1,1,1,2,1,1,... in both directions, and a seam every
     * eleven dots reads as a plaid laid over the letters. Fixing the CELL to
     * whole device pixels and resampling the master at a fractional step puts
     * every dot and every gap on the same pitch, and costs at most one cell of
     * word width. A fractional box filter is also the more honest resampler.
     *
     * COLUMNS are counted from the letter's own left edge, which is what makes
     * every instance of a letter identical however the word places it. ROWS
     * are counted from the master grid's own origin, shared by every glyph, so
     * the flat topped letters keep one cap line. A cell lights on area, and
     * the area outside the glyph counts against it, so a letter never grows a
     * column it has not earned.
     */
    /**
     * Whether one coarse cell of a glyph lights: area coverage, plus square
     * corners.
     *
     * Area alone rounds off every right angle. A cell that straddles the end
     * of an arm AND its top edge holds fx * fy of ink, so it goes dark when
     * each edge on its own would have rounded in (0.7 * 0.7 is 0.49), and a
     * cell straddling an inside corner lights when both edges would have
     * rounded away. That is the one cell nub Kai saw on the E's arms, the T's
     * bar and the B's joins: the rows between the corners reach a cell further
     * than the two corner rows. So when the ink (or the blank) in a cell is
     * one exact rectangle at a corner of the cell, at least half of it each
     * way, and both of its free edges run on straight in the master for
     * SQUARE_RUN cells past the cell, the edges round independently and the
     * corner follows them. The straight run is what spares the curves: a
     * staircase on an S, an O or a diagonal is never straight both ways for
     * that long at one corner, and a flat cut terminal (the S's, the C's) is,
     * so it squares like the E. Measured over steps 1 to 10 on every glyph:
     * the O and the V do not change at all.
     */
    const SQUARE_RUN = (step: number) => Math.max(3, Math.ceil(step / 2));
    const lights = (
      g: (typeof glyphs)[number],
      step: number,
      area: number,
      x0: number,
      x1: number,
      y0: number,
      y1: number,
    ) => {
      const ink = (r: number, c: number) => {
        const lr = r - g.row0;
        return lr >= 0 && lr < g.rows && c >= 0 && c < g.cols && g.cells[lr * g.cols + c] === 1;
      };
      let on = 0;
      // Bounding boxes of the ink and of the blank inside this cell.
      const bi = [Infinity, -Infinity, Infinity, -Infinity];
      const bv = [Infinity, -Infinity, Infinity, -Infinity];
      for (let r = Math.floor(y0); r < Math.ceil(y1); r++) {
        const wy = Math.min(y1, r + 1) - Math.max(y0, r);
        if (wy <= 1e-9) continue;
        for (let c = Math.floor(x0); c < Math.ceil(x1); c++) {
          const wx = Math.min(x1, c + 1) - Math.max(x0, c);
          if (wx <= 1e-9) continue;
          const b = ink(r, c) ? bi : bv;
          if (b === bi) on += wx * wy;
          b[0] = Math.min(b[0], Math.max(x0, c));
          b[1] = Math.max(b[1], Math.min(x1, c + 1));
          b[2] = Math.min(b[2], Math.max(y0, r));
          b[3] = Math.max(b[3], Math.min(y1, r + 1));
        }
      }
      // The denominator is the whole box, so the blank outside a letter
      // counts against it and a letter never grows a column it has not
      // earned.
      const lit = on / area >= COVERAGE;
      const eps = 1e-6;
      /** Is `b` one exact rectangle of `want` at a corner, edges running on? */
      const corner = (b: number[], amount: number, want: boolean, strict: boolean) => {
        const w = b[1] - b[0];
        const h = b[3] - b[2];
        if (amount <= eps || Math.abs(amount - w * h) > eps) return false;
        if (w >= step - eps || h >= step - eps) return false;
        if (strict ? w <= step / 2 || h <= step / 2 : w < step / 2 || h < step / 2) return false;
        const left = b[0] <= x0 + eps;
        const top = b[2] <= y0 + eps;
        if (left === b[1] >= x1 - eps || top === b[3] >= y1 - eps) return false;
        // Integer master lines: the rectangle's free vertical and horizontal
        // edges, and the master column and row either side of each.
        const ex = left ? b[1] : b[0];
        const ey = top ? b[3] : b[2];
        const inC = left ? ex - 1 : ex;
        const outC = left ? ex : ex - 1;
        const inR = top ? ey - 1 : ey;
        const outR = top ? ey : ey - 1;
        const run = SQUARE_RUN(step);
        const ry = top ? Math.floor(b[2] + eps) - 1 : Math.ceil(b[3] - eps);
        const rx = left ? Math.floor(b[0] + eps) - 1 : Math.ceil(b[1] - eps);
        for (let k = 0; k < run; k++) {
          const r = ry + (top ? -k : k);
          if (ink(r, inC) !== want || ink(r, outC) === want) return false;
          const c = rx + (left ? -k : k);
          if (ink(inR, c) !== want || ink(outR, c) === want) return false;
        }
        return true;
      };
      // Ties go to the ink, as they do in the coverage test.
      if (!lit) return corner(bi, on, true, false);
      return !corner(bv, area - on, false, true);
    };

    /** Row stride for the packed (row, column) keys the coarsener returns. */
    const KEY = 1 << 16;
    const coarseCache = new Map<string, { cols: number; list: number[]; kinds: number[] }>();
    /**
     * Whether a quarter of a coarse cell is mostly ink. Read only for cells
     * that `lights` has already lit, to pick their logo piece: it never adds
     * or removes a cell, so the letterforms are exactly what they were.
     */
    const half = (g: (typeof glyphs)[number], x0: number, x1: number, y0: number, y1: number) => {
      let on = 0;
      for (let r = Math.floor(y0); r < Math.ceil(y1); r++) {
        const wy = Math.min(y1, r + 1) - Math.max(y0, r);
        const lr = r - g.row0;
        if (wy <= 1e-9 || lr < 0 || lr >= g.rows) continue;
        for (let c = Math.floor(x0); c < Math.ceil(x1); c++) {
          const wx = Math.min(x1, c + 1) - Math.max(x0, c);
          if (wx <= 1e-9 || c < 0 || c >= g.cols) continue;
          if (g.cells[lr * g.cols + c] === 1) on += wx * wy;
        }
      }
      return on >= ((x1 - x0) * (y1 - y0)) / 2;
    };
    const coarsen = (gi: number, step: number) => {
      const key = `${gi}:${step}`;
      const hit = coarseCache.get(key);
      if (hit) return hit;
      const g = glyphs[gi];
      const cols = Math.ceil(g.cols / step);
      const area = step * step;
      const list: number[] = [];
      const kinds: number[] = [];
      const dy1 = Math.ceil((g.row0 + g.rows) / step) - 1;
      for (let dy = Math.floor(g.row0 / step); dy <= dy1; dy++) {
        const y0 = dy * step;
        const y1 = y0 + step;
        for (let dx = 0; dx < cols; dx++) {
          const x0 = dx * step;
          const x1 = x0 + step;
          if (!lights(g, step, area, x0, x1, y0, y1)) continue;
          list.push(dy * KEY + dx);
          const xm = x0 + step / 2;
          const ym = y0 + step / 2;
          const k = pieceFor(
            half(g, x0, xm, y0, ym),
            half(g, xm, x1, y0, ym),
            half(g, x0, xm, ym, y1),
            half(g, xm, x1, ym, y1),
            gi * 7919 + dy * 131 + dx,
          );
          // A cell lit by the square-corner rule can have no quarter over
          // half: it gets the square.
          kinds.push(k < 0 ? 0 : k);
        }
      }
      const out = { cols, list, kinds };
      coarseCache.set(key, out);
      return out;
    };

    /**
     * Assemble a word from coarsened glyphs. Letter positions are rounded to
     * whole display cells, which costs a fraction of a pixel of tracking and
     * buys letters that sit square on the grid they are drawn with.
     */
    const buildWord = (mask: (typeof WORD_MASKS)[number], step: number, seed: number): Cells => {
      const set = new Map<number, number>();
      const letters: [number, number][] = [];
      const parts: { g: number; at: number }[] = [];
      let cols = 0;
      for (const place of mask.place) {
        const g = coarsen(place.g, step);
        const at = Math.round(place.col / step);
        cols = Math.max(cols, at + g.cols);
        letters.push([at, at + g.cols - 1]);
        parts.push({ g: place.g, at });
        g.list.forEach((k, j) => {
          const dy = Math.floor(k / KEY);
          set.set(dy * KEY + at + (k - dy * KEY), g.kinds[j]);
        });
      }
      const cellsAt: [number, number][] = [];
      for (const [k, kind] of set) {
        const dy = Math.floor(k / KEY);
        cellsAt.push([dy * cols + (k - dy * KEY), kind]);
      }
      cellsAt.sort((a, b) => a[0] - b[0]);
      const w = makeCells(
        cols,
        Math.ceil(GRID_ROWS / step),
        cellsAt.map((c) => c[0]),
        seed,
        CHALK,
        cellsAt.map((c) => c[1]),
      );
      w.letters = letters;
      w.parts = parts;
      return w;
    };

    /** The strike through a word: cells, on the word's own grid, in red. */
    const buildStrike = (word: Cells, seed: number): Cells => {
      const cols = word.cols + STRIKE_OVER * 2;
      const idx: number[] = [];
      for (let r = 0; r < STRIKE_ROWS; r++) for (let c = 0; c < cols; c++) idx.push(r * cols + c);
      return makeCells(cols, STRIKE_ROWS, idx, seed, STRIKE);
    };

    /**
     * Everything below draws the RESTING picture, and it draws it on whole
     * device pixels.
     *
     * A dot is a square of a few pixels. Drawn at a fractional offset it is
     * antialiased into a soft grey blob, and the grid's fractional cell means
     * almost every dot was landing that way and no two letters were softened
     * alike. Snapping to the device grid costs at most half a pixel of
     * position, which nothing can see, and buys a square with edges.
     */
    const px = (v: number) => Math.round(v * dpr);

    /**
     * One letter, drawn once per layout. A word is then composed by blitting
     * these, which is what makes two instances of a letter identical down to
     * the pixel rather than merely down to the cell.
     */
    const sprites = new Map<number, HTMLCanvasElement | null>();
    const sprite = (gi: number, rows: number) => {
      const hit = sprites.get(gi);
      if (hit !== undefined) return hit;
      const g = coarsen(gi, step);
      const el = document.createElement("canvas");
      el.width = g.cols * cellDev;
      el.height = rows * cellDev;
      const c2 = el.width && el.height ? el.getContext("2d") : null;
      if (!c2) {
        sprites.set(gi, null);
        return null;
      }
      c2.fillStyle = CHALK;
      c2.beginPath();
      g.list.forEach((k, j) => {
        const dy = Math.floor(k / KEY);
        tracePiece(c2, g.kinds[j], (k - dy * KEY) * cellDev, dy * cellDev, cellDev);
      });
      c2.fill();
      sprites.set(gi, el);
      return el;
    };

    /** The resting cells, drawn once, so an untouched word is one blit. */
    const bake = (c: Cells) => {
      const w = c.cols * cellDev;
      const h = c.rows * cellDev;
      if (w < 1 || h < 1) return null;
      const el = document.createElement("canvas");
      el.width = w;
      el.height = h;
      const g = el.getContext("2d");
      if (!g) return null;
      if (c.parts.length) {
        for (const part of c.parts) {
          const sp = sprite(part.g, c.rows);
          if (sp) g.drawImage(sp, part.at * cellDev, 0);
        }
        return el;
      }
      g.fillStyle = c.colour;
      g.beginPath();
      for (let i = 0; i < c.ink.length; i++) {
        const n = c.ink[i];
        const gx = n % c.cols;
        tracePiece(g, c.kind[i], gx * cellDev, ((n - gx) / c.cols) * cellDev, cellDev);
      }
      g.fill();
      return el;
    };

    const layout = () => {
      const stageBox = stage.getBoundingClientRect();
      const textBox = h1.getBoundingClientRect();
      // Clamped at 3 rather than 2: on a 2x screen at 110% browser zoom the
      // ratio is 2.2, and drawing at 2 leaves the browser to rescale the
      // canvas, which undoes every snapped edge below.
      dpr = Math.min(3, window.devicePixelRatio || 1);
      cssW = stageBox.width;
      cssH = stageBox.height;
      const bw = Math.round(cssW * dpr);
      const bh = Math.round(cssH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const left = textBox.left - stageBox.left;
      const width = textBox.width;
      if (width < 1 || cssH < 1) {
        words = [];
        strikes = [];
        sim = [];
        return;
      }
      // The cell is a whole number of DEVICE pixels, the smallest that still
      // clears MIN_CELL, so every dot and every gap sits on one pitch. The
      // master grid is then resampled at whatever fractional step lands that
      // many cells across the measured box, which is the opposite of the old
      // order and the whole fix for the moire.
      cellDev = Math.max(1, Math.ceil(MIN_CELL * dpr));
      cell = cellDev / dpr;
      step = Math.max(1, maxCols / Math.max(1, Math.round(width / cell)));
      coarseCache.clear();
      sprites.clear();
      words = WORD_MASKS.map((m, i) => buildWord(m, step, i * 1000003));
      const rows = words[0].rows;
      const blockH = words.length * rows * cell + (words.length - 1) * GAP_ROWS * cell;
      // Snapped to whole device pixels, so a blit lands 1:1 and the pitch
      // inside the sprite survives its placement on the page.
      const snap = (v: number) => Math.round(v * dpr) / dpr;
      let y = snap((cssH - blockH) / 2);
      strikes = words.map((w, i) => {
        // Each word is CENTRED in the box, matching the h1's text-align, so
        // the shorter words sit under the middle of the longest rather than
        // flush with its left edge.
        w.x0 = snap(left + (width - w.cols * cell) / 2);
        w.y0 = y;
        w.cache = bake(w);
        y += (rows + GAP_ROWS) * cell;
        if (i > 1) return null;
        const s = buildStrike(w, 7700003 + i * 131);
        s.x0 = w.x0 - STRIKE_OVER * cell;
        s.y0 = w.y0 + Math.round(w.rows / 2 - STRIKE_ROWS / 2) * cell;
        s.cache = bake(s);
        return s;
      });
      sim = [...words, ...strikes.filter((s): s is Cells => s !== null)];

      /*
        The zoom anchor is the MIDDLE LETTER of OBSESSION, its middle S, and
        every part of that is derived rather than typed, so it survives a
        re-bake at another resolution. The letters come from the mask's own
        placements; within the middle one the anchor is its DEEPEST INTERIOR
        POINT, found by a distance transform: the ink cell furthest from any
        non-ink cell, and how far that is.

        The deepest point rather than a point on a stroke, because the letter
        only consumes the screen if what fills the screen is solid ink. The
        first attempt anchored on the longest ink run across the letter's
        middle row, which for an S is its diagonal, and magnifying a diagonal
        shows the staircase of its own edge: the end of the zoom was black and
        white blocks rather than a letter. The clearance the transform returns
        is exactly the radius of solid ink around the anchor, which is what
        the scale is then solved against.
      */
      const o = words[words.length - 1];
      const inkSet = new Set(o.ink);
      const [lo, hi] = o.letters.length
        ? o.letters[Math.floor((o.letters.length - 1) / 2)]
        : [0, o.cols - 1];

      // Padded by one cell of non-ink on every side, so a stroke that touches
      // the letter's edge is correctly shallow rather than infinitely deep.
      const gw = hi - lo + 3;
      const gh = o.rows + 2;
      const INF = 1e9;
      const dist = new Float32Array(gw * gh);
      for (let y2 = 0; y2 < gh; y2++) {
        for (let x = 0; x < gw; x++) {
          const inside =
            y2 > 0 && y2 <= o.rows && x > 0 && x <= hi - lo + 1 &&
            inkSet.has((y2 - 1) * o.cols + lo + x - 1);
          dist[y2 * gw + x] = inside ? INF : 0;
        }
      }
      const D = 1;
      const DD = Math.SQRT2;
      for (let y2 = 1; y2 < gh; y2++) {
        for (let x = 1; x < gw - 1; x++) {
          const i = y2 * gw + x;
          if (dist[i] === 0) continue;
          dist[i] = Math.min(
            dist[i],
            dist[i - gw] + D,
            dist[i - 1] + D,
            dist[i - gw - 1] + DD,
            dist[i - gw + 1] + DD,
          );
        }
      }
      let deepest = 0;
      let bestX = lo;
      let bestY = Math.floor(o.rows / 2);
      for (let y2 = gh - 2; y2 >= 0; y2--) {
        for (let x = gw - 2; x >= 1; x--) {
          const i = y2 * gw + x;
          if (dist[i] === 0) continue;
          dist[i] = Math.min(
            dist[i],
            dist[i + gw] + D,
            dist[i + 1] + D,
            dist[i + gw + 1] + DD,
            dist[i + gw - 1] + DD,
          );
          if (dist[i] > deepest) {
            deepest = dist[i];
            bestX = lo + x - 1;
            bestY = y2 - 1;
          }
        }
      }
      // The clearance is a radius in cells; half a cell of it is the anchor's
      // own cell, so the solid radius around the anchor point is this less a
      // half. Never below one cell.
      const clearance = Math.max(1, deepest - 0.5);
      ax = o.x0 + (bestX + 0.5) * cell;
      ay = o.y0 + (bestY + 0.5) * cell;
      // The stroke has to cover the furthest CORNER from the anchor, not just
      // the wider half of the width: a centred word puts the corners further
      // away than either edge.
      const reachOut = Math.max(
        Math.hypot(ax, ay),
        Math.hypot(cssW - ax, ay),
        Math.hypot(ax, cssH - ay),
        Math.hypot(cssW - ax, cssH - ay),
      );
      // Solid ink of radius `clearance` cells around the anchor has to reach
      // the furthest corner. The margin is for the exponential's last step.
      scaleMax = (1.15 * reachOut) / (clearance * cell);
    };

    /**
     * Where the timeline has each word, written onto the cells themselves.
     * Both the paint and the pointer read it, so a cell cannot be drawn in one
     * place and pushed as though it were in another.
     */
    const syncScatter = () => {
      const q = still.matches ? 0 : p;
      const d = [slice(q, TIMELINE.word1), slice(q, TIMELINE.word2), 0];
      const z = slice(q, TIMELINE.zoom);
      // Exponential in z, so the growth reads as a zoom rather than a slide.
      const scale = z > 0 ? Math.exp(Math.log(scaleMax) * z) : 1;
      words.forEach((w, i) => {
        w.scatter = d[i] ?? 0;
        w.zoom = i === words.length - 1 ? scale : 1;
        const strike = strikes[i];
        if (strike) strike.scatter = w.scatter;
      });
    };

    /**
     * One step of the pointer simulation over every cell, returning the
     * largest velocity and displacement as MAXIMA rather than means: a mean
     * over three words while a cursor disturbs a few hundred cells reads as
     * settled while the cells under it are still visibly moving.
     */
    const simulate = (px: number | null, py: number | null) => {
      let motion = 0;
      let offset = 0;
      for (const w of sim) {
        // A word that has finished scattering is off the page, so it is not
        // drawn and there is nothing to disturb.
        if (w.scatter >= 1) {
          w.bent = false;
          continue;
        }
        /*
          THE ZOOM IS A CANVAS TRANSFORM, so the coordinates this simulation
          works in are not the ones the reader is pointing at. Map the cursor
          back through it, and divide the radius and the force by the same
          factor, so the wake keeps ONE SIZE ON SCREEN while the letter grows
          underneath it. Without the mapping the cursor pushed whatever
          happened to sit at that spot in untransformed space, which is why
          the effect appeared to die partway into the zoom.
        */
        const s = w.zoom;
        const zx = px === null ? null : ax + (px - ax) / s;
        const zy = py === null ? null : ay + (py - ay) / s;
        const r = (cell * RADIUS_CELLS * (1 + w.scatter)) / s;
        const r2 = r * r;
        /*
          The push tapers out as the zoomed word turns solid, and the drawn
          offset with it (see `solidity`). It used to run at full strength
          while two cells fitted the wake, which is 13x, and by then a cell is
          30px on screen: pushing it slid visible blocks out of the letter's
          edge, which Kai saw as a glitch in the zoom. `free` is 1 for the
          words that never zoom.
        */
        const free = 1 - solidity(s);
        const push = (cell * PUSH * free) / s;
        /** Screen pixels per simulation pixel of offset, as it is drawn. */
        const seen = Math.max(1, s * free);
        /*
          The throw the scroll has applied so far. It has to be in the distance
          below, because that is where the cell is DRAWN: without it the
          pointer pushed cells from the position they left, so running a cursor
          through the drifting cloud did nothing while the empty space the
          words came from stirred cells a hundred pixels away.
        */
        // Loose cells take a wider wake than a settled word, which is what a
        // cloud looks like when a hand passes through it: that is the
        // `1 + scatter` in the radius above.
        const reach = THROW * cell * w.scatter;
        let worst = 0;
        let worstV = 0;
        for (let i = 0; i < w.ink.length; i++) {
          const n = w.ink[i];
          const gx = n % w.cols;
          const gy = (n - gx) / w.cols;
          if (zx !== null && zy !== null && push > 0) {
            const k = w.tw[i] * reach;
            const dx = w.x0 + gx * cell + w.ox[i] * free + w.tx[i] * k - zx;
            const dy = w.y0 + gy * cell + w.oy[i] * free + w.ty[i] * k - zy;
            const d2 = dx * dx + dy * dy;
            if (d2 < r2) {
              const d = Math.sqrt(d2) || 0.0001;
              // Falloff squared: a soft edge, so the disturbance has no rim.
              const f = (1 - d / r) ** 2 * push * w.jitter[i];
              w.vx[i] += (dx / d) * f;
              w.vy[i] += (dy / d) * f;
            }
          }
          w.vx[i] = (w.vx[i] - w.ox[i] * SPRING) * DAMP;
          w.vy[i] = (w.vy[i] - w.oy[i] * SPRING) * DAMP;
          w.ox[i] += w.vx[i];
          w.oy[i] += w.vy[i];
          const v = Math.abs(w.vx[i]) + Math.abs(w.vy[i]);
          if (v > worstV) worstV = v;
          const o = Math.abs(w.ox[i]) + Math.abs(w.oy[i]);
          if (o > worst) worst = o;
        }
        // Measured in SCREEN pixels, so the thresholds still mean what they
        // meant before the zoom magnified everything under them.
        w.bent = worst * seen > REST_D;
        if (worstV * seen > motion) motion = worstV * seen;
        if (worst * seen > offset) offset = worst * seen;
      }
      return { motion, offset };
    };

    const rest = () => {
      for (const w of sim) {
        w.ox.fill(0);
        w.oy.fill(0);
        w.vx.fill(0);
        w.vy.fill(0);
        w.bent = false;
      }
    };

    /**
     * A moving cell, drawn in DEVICE pixels on whole coordinates, exactly like
     * the resting sprite.
     *
     * A dot at a fractional offset is antialiased across the pixels it
     * straddles, which spreads its ink and dims it. That is why a cell the
     * cursor had touched went visibly grey beside its untouched neighbours,
     * and it read as the dots changing colour under the pointer. Motion
     * quantised to a device pixel is invisible at this size; a dot that
     * changes colour when you point at it is not.
     */
    const drawCells = (c: Cells, d: number) => {
      // Pieces shrink a little and tumble as they blow away, so the word
      // reads as loose blocks of the mark coming apart.
      const size = cellDev * (1 - 0.25 * d);
      const reach = THROW * cell * d;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = c.colour;
      ctx.globalAlpha = 1 - d;
      ctx.beginPath();
      for (let i = 0; i < c.ink.length; i++) {
        const n = c.ink[i];
        const gx = n % c.cols;
        const gy = (n - gx) / c.cols;
        const k = c.tw[i] * reach;
        const x = Math.round((c.x0 + gx * cell + c.ox[i] + c.tx[i] * k) * dpr);
        const y = Math.round((c.y0 + gy * cell + c.oy[i] + c.ty[i] * k) * dpr);
        const turn = ((c.ox[i] - c.oy[i]) / cell) * 0.12 * c.jitter[i] + d * c.tw[i] * c.tx[i] * 3;
        if (turn === 0) tracePiece(ctx, c.kind[i], x, y, cellDev);
        else tracePieceTurned(ctx, c.kind[i], x + cellDev / 2, y + cellDev / 2, size, turn);
      }
      ctx.fill();
      ctx.restore();
    };

    /** One blit if nothing has moved it, cell by cell if anything has. */
    const draw = (c: Cells, d: number) => {
      if (d <= 0 && !c.bent && c.cache) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(c.cache, px(c.x0), px(c.y0));
        ctx.restore();
      } else {
        drawCells(c, d);
      }
    };

    /**
     * The zoom, drawn in DEVICE pixels like everything else, so it starts as
     * the exact picture the resting sprite was and never antialiases.
     *
     * Every cell edge is its grid line pushed through the zoom and rounded,
     * and a cell's right edge is computed by the same expression as its
     * neighbour's left edge, so abutting cells share a pixel boundary: no
     * seam, no overlap, at any scale. The dot is the cell less the resting
     * gap (the sprite's own `cellDev - dot`, 1 device pixel in practice), and
     * the gap fills with ink at `solidity`, a second pass of whole cells at
     * that alpha under the dots. At z = 0 that is the sprite to the pixel; by
     * SOLID_AT it is solid ink; nothing between switches in one frame.
     */
    const drawZoom = (word: Cells) => {
      const s = word.zoom;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = word.colour;
      if (s >= scaleMax) {
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
        return;
      }
      const solid = solidity(s);
      const free = 1 - solid;
      const k = s * dpr;
      const bx = ax * dpr * (1 - s);
      const by = ay * dpr * (1 - s);
      const W = canvas.width;
      const H = canvas.height;
      /** Whole cells for the solid fill, or the cells' logo pieces. */
      const pass = (alpha: number, pieces: boolean) => {
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        for (let i = 0; i < word.ink.length; i++) {
          const n = word.ink[i];
          const gx = n % word.cols;
          const gy = (n - gx) / word.cols;
          const ox = word.x0 + word.ox[i] * free;
          const oy = word.y0 + word.oy[i] * free;
          const l = Math.round((ox + gx * cell) * k + bx);
          const r = Math.round((ox + (gx + 1) * cell) * k + bx);
          if (r <= 0 || l >= W) continue;
          const t = Math.round((oy + gy * cell) * k + by);
          const b = Math.round((oy + (gy + 1) * cell) * k + by);
          if (b <= 0 || t >= H) continue;
          if (pieces) tracePiece(ctx, word.kind[i], l, t, r - l, b - t);
          else ctx.rect(l, t, r - l, b - t);
        }
        ctx.fill();
      };
      if (solid > 0) pass(solid, false);
      if (solid < 1) pass(1, true);
      ctx.restore();
    };

    const paint = () => {
      ctx.clearRect(0, 0, cssW, cssH);
      syncScatter();
      const z = slice(still.matches ? 0 : p, TIMELINE.zoom);
      words.forEach((word, i) => {
        const scattering = word.scatter;
        if (i < 2 && scattering >= 1) return;
        if (i === 2 && z > 0) {
          drawZoom(word);
          return;
        }
        draw(word, scattering);
        // The two struck words, and not the third. That is the argument. The
        // strike goes over the letters it crosses, and disperses with them.
        const strike = strikes[i];
        if (strike) draw(strike, scattering);
      });
      stage.dataset.words = "ready";
    };

    const frame = () => {
      raf = 0;
      const interactive = (fine.matches || touching) && !still.matches;
      let px: number | null = null;
      let py: number | null = null;
      if (interactive && cx !== null && cy !== null) {
        const b = canvas.getBoundingClientRect();
        px = cx - b.left;
        py = cy - b.top;
      }
      syncScatter();
      const { motion, offset } = simulate(px, py);
      paint();
      const moving = motion > REST_V;
      const bent = offset > REST_D;
      /*
        Sleep as soon as nothing is CHANGING. A cursor parked motionless in
        the words is an idle page: the cells reach equilibrium against a force
        that is not moving, and every frame after that draws the same picture.
        Both things that can change it, the cursor moving and the reader
        scrolling, wake the loop themselves.
      */
      if (moving || (bent && px === null)) {
        raf = requestAnimationFrame(frame);
      } else if (!moving && !bent && px === null) {
        // Snap the residue away, so the resting word is pixel-identical to
        // the one that was served.
        rest();
        paint();
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onProgress = (e: Event) => {
      p = (e as CustomEvent<number>).detail;
      schedule();
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !fine.matches || still.matches) return;
      cx = e.clientX;
      cy = e.clientY;
      schedule();
    };
    const onLeave = (e: PointerEvent) => {
      // A finger is followed by the touch events below: the browser cancels
      // its pointer as soon as the drag becomes a scroll.
      if (e.pointerType === "touch") return;
      cx = null;
      cy = null;
      schedule();
    };
    /*
      TOUCH (Kai, 2026-12-09: the dragging effect was missing on a phone).
      Touch events keep firing while the page scrolls under the finger, unlike
      pointer events, and they are passive, so scrolling stays native and the
      finger pushes the cells exactly as a cursor does.
    */
    const onTouch = (e: TouchEvent) => {
      if (still.matches) return;
      const t = e.touches[0];
      if (!t) return;
      touching = true;
      cx = t.clientX;
      cy = t.clientY;
      schedule();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length) return;
      touching = false;
      cx = null;
      cy = null;
      schedule();
    };
    const onResize = () => {
      layout();
      rest();
      schedule();
    };
    const onMedia = () => {
      rest();
      schedule();
    };

    p =
      Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--p"),
      ) || 0;
    layout();
    paint();

    const ro = new ResizeObserver(onResize);
    ro.observe(stage);
    window.addEventListener(PROGRESS_EVENT, onProgress);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    stage.addEventListener("touchstart", onTouch, { passive: true });
    stage.addEventListener("touchmove", onTouch, { passive: true });
    stage.addEventListener("touchend", onTouchEnd, { passive: true });
    stage.addEventListener("touchcancel", onTouchEnd, { passive: true });
    still.addEventListener("change", onMedia);
    fine.addEventListener("change", onMedia);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener(PROGRESS_EVENT, onProgress);
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      stage.removeEventListener("touchstart", onTouch);
      stage.removeEventListener("touchmove", onTouch);
      stage.removeEventListener("touchend", onTouchEnd);
      stage.removeEventListener("touchcancel", onTouchEnd);
      still.removeEventListener("change", onMedia);
      fine.removeEventListener("change", onMedia);
      delete stage.dataset.words;
    };
  }, []);

  return <canvas ref={ref} className="words-canvas" aria-hidden="true" />;
}
