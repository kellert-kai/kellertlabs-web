"use client";

import { useEffect, useRef } from "react";

import { CAP, layoutWord, type WordLayout } from "@/lib/block-font";
import { BAR, GAP, SQUARE, hash01, tracePiece, tracePieceTurned } from "@/lib/logo-shapes";
import { WORDS } from "@/lib/site";
import { PROGRESS_EVENT, TIMELINE, slice } from "@/lib/timeline";

/**
 * The three words as pieces of the KL mark, moved by two causes and nothing
 * else.
 *
 * THE SCROLL. MOTIVATION comes apart first: every piece leaves ON ITS OWN,
 * with its own direction, distance, spin and moment, and fades as it goes,
 * and the red strike through it leaves the same way, because the strike is
 * pieces too. DISCIPLINE does the same. OBSESSION then expands about one
 * square in the middle stroke of its middle S until that one square is larger
 * than the screen, at which point the canvas is chalk, the same chalk the
 * page underneath is becoming, so the stage unpins onto a page the letter
 * painted.
 *
 * THE POINTER. A cursor or a finger crossing the words pushes the pieces it
 * passes aside and they spring back behind it, which is the recipe in
 * components/wordmark-canvas.tsx applied to three words instead of one. The
 * two causes compose: a piece's position is its home, plus the pointer's
 * push, plus the scroll's throw. During the zoom the push fades out, because a
 * letter the size of the screen has nothing left to disturb.
 *
 * Nothing loops on its own. The frame loop runs while the pointer is pushing
 * or the pieces are springing back, and stops as soon as they are home; a
 * scroll schedules exactly one frame. An idle page holds no animation frame.
 *
 * WHY BLOCK LETTERS (Kai, 2026-12-15: "fix all these letters, how they're
 * changing shape"). The words used to be the display face rasterised to a
 * mask and coarsened to about six rows of cells, with a hash choosing the
 * piece in each cell. The letters came out lopsided and noisy, and the zoom
 * swapped the pieces for solid rectangles partway in, so the word visibly
 * changed shape as it grew. Now every letter is drawn by hand on a module
 * grid (lib/block-font.ts), symmetrical module for module, and ONE geometry
 * is drawn at every moment: at rest, pushed, scattering and at every scale of
 * the zoom. There is no second way to draw a word, so there is nothing for it
 * to change into.
 *
 * The real h1 stays in the document under this canvas and is hidden only once
 * the first paint has happened, so no-JS and screen readers keep the words as
 * text.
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
    /** Share of the zoom over which the ground fades to the word's colour. */
    const WASH_FROM = 0.6;
    const WASH_TO = 0.96;
    /** The divisor in `.words h1`'s font size in globals.css. Keep in step. */
    const EM_WIDE = 7.18;
    /** Modules between words. */
    const GAP_ROWS = 2;
    /**
     * How far a piece travels on the scroll, in CSS px: a base plus a share
     * of the module, so the cloud is about as wide on a phone, where a module
     * is 5px, as it reads on a desktop, where it is 10px. Each piece then
     * takes its own fraction of this.
     */
    const throwOf = (cell: number) => 60 + cell * 8;
    /**
     * How much of a word's scatter range is spent on pieces STARTING. Each
     * piece waits its own hashed share of this before it moves, so the word
     * peels apart piece by piece; the rest of the range is one piece's flight.
     */
    const STAGGER = 0.5;
    /**
     * MOTIVATION and DISCIPLINE are struck through, and OBSESSION is not.
     * That is the page's whole argument in one mark, and it is the only colour
     * on the site: see DESIGN.md, Colour, which was amended for it rather than
     * quietly broken. It never meets the white page, because both words are
     * gone long before the palette turns.
     */
    const STRIKE = "#e8342a";
    /** Strike overhang past the word, in modules a side. */
    const STRIKE_OVER = 1;

    /*
      The pointer simulation, tuned on the wordmark and kept identical here so
      the two read as one gesture. The wake is a base plus a share of the
      module, like the throw, so it keeps its size on screen whatever size the
      pieces are. A parked cursor always reaches equilibrium however hard it
      pushes, because the falloff sends the force to zero at the rim while the
      spring's pull keeps growing, so the two always cross.
    */
    const radiusOf = (cell: number) => 44 + cell * 2.6;
    /** Push per frame, as a fraction of the radius. */
    const PUSH = 0.05;
    const SPRING = 0.055;
    const DAMP = 0.86;
    /** Sleep thresholds in CSS px: velocity per frame, and displacement. */
    const REST_V = 0.05;
    const REST_D = 0.15;
    /** The zoom scale by which the pointer's push has faded out. */
    const CALM_AT = 3;

    /**
     * How CALM the zoomed word is, 0 at rest to 1 at CALM_AT, eased and
     * continuous in the scale. A piece pushed a few pixels at rest is
     * magnified with everything else, so a zoomed letter would show pieces
     * sticking out of its edge; the drawn offset and the push both fade by
     * this, so displaced pieces ease home on the scroll itself, whether or
     * not the frame loop is running. It moves pieces home and does nothing
     * else: the pieces themselves are the same at every scale.
     */
    const calm = (s: number) => {
      if (s <= 1) return 0;
      const t = Math.min(1, Math.log(s) / Math.log(CALM_AT));
      return t * t * (3 - 2 * t);
    };

    /**
     * A set of pieces in one colour on one module grid. A word is one of
     * these and so is the strike through it, which is what makes the strike
     * come apart exactly as the letters do rather than sit over them as a bar.
     */
    type Cells = {
      cols: number;
      rows: number;
      n: number;
      /** Each piece's module and which of SHAPES it is. */
      gx: Int16Array;
      gy: Int16Array;
      kind: Uint8Array;
      /** The scroll's throw, per piece: direction, share of the distance,
          spin in radians, and how long it waits before it leaves. */
      tx: Float32Array;
      ty: Float32Array;
      far: Float32Array;
      spin: Float32Array;
      wait: Float32Array;
      /** Pointer displacement and velocity. */
      ox: Float32Array;
      oy: Float32Array;
      vx: Float32Array;
      vy: Float32Array;
      /** Per piece weight for the pointer, so the hole is never a circle. */
      jitter: Float32Array;
      x0: number;
      y0: number;
      colour: string;
      /** How far through its scatter, 0 to 1. Read by the paint AND the
          pointer, so the two cannot disagree about where a piece is. */
      scatter: number;
      /** The scale it is drawn at, 1 for everything but the zoom. */
      zoom: number;
      cache: HTMLCanvasElement | null;
      /** Set by the simulation, so a paint never rescans every piece to ask. */
      bent: boolean;
    };

    const layouts = WORDS.map((w) => layoutWord(w));
    const maxCols = Math.max(...layouts.map((l) => l.cols));

    let words: Cells[] = [];
    /** One per word, or null where a word is not struck through. */
    let strikes: (Cells | null)[] = [];
    /** Everything the pointer can disturb, flat, so one pass covers it. */
    let sim: Cells[] = [];
    /** The module in CSS px, derived from `cellDev` so it is exact in device pixels. */
    let cell = 0;
    /** The module in whole device pixels. Everything crisp follows from this. */
    let cellDev = 1;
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

    const makeCells = (
      l: Pick<WordLayout, "cols" | "rows" | "gx" | "gy" | "kind">,
      seed: number,
      colour: string,
    ): Cells => {
      const n = l.gx.length;
      const c: Cells = {
        cols: l.cols,
        rows: l.rows,
        n,
        gx: Int16Array.from(l.gx),
        gy: Int16Array.from(l.gy),
        kind: Uint8Array.from(l.kind),
        tx: new Float32Array(n),
        ty: new Float32Array(n),
        far: new Float32Array(n),
        spin: new Float32Array(n),
        wait: new Float32Array(n),
        ox: new Float32Array(n),
        oy: new Float32Array(n),
        vx: new Float32Array(n),
        vy: new Float32Array(n),
        jitter: new Float32Array(n),
        x0: 0,
        y0: 0,
        colour,
        scatter: 0,
        zoom: 1,
        cache: null,
        bent: false,
      };
      for (let i = 0; i < n; i++) {
        /*
          EVERY PIECE ON ITS OWN (Kai, 2026-12-15: "make sure all the small
          shapes discard on their own"). Five separate hashes of the piece's
          own index, so its direction, its distance, its spin and its moment
          share nothing with each other or with a neighbour: no row, column
          or letter moves as a group. A hash, not Math.random(), so a piece
          behaves identically on every resize and every visit, which is what
          makes the scroll reversible.
        */
        const k = seed + i * 5;
        const angle = hash01(k) * Math.PI * 2;
        c.tx[i] = Math.cos(angle);
        // Biased upward, so the words blow away rather than sink.
        c.ty[i] = Math.sin(angle) - 0.35;
        c.far[i] = 0.4 + hash01(k + 1) * 0.9;
        // Up to about 200 degrees either way.
        c.spin[i] = (hash01(k + 2) * 2 - 1) * 3.5;
        c.wait[i] = hash01(k + 3) * STAGGER;
        c.jitter[i] = 0.55 + hash01(k + 4) * 0.9;
      }
      return c;
    };

    /**
     * The strike through a word: the mark's bar, one length per module, on
     * the word's own grid, in red, through the middle row.
     */
    const buildStrike = (word: Cells, seed: number): Cells => {
      const cols = word.cols + STRIKE_OVER * 2;
      const gx = Array.from({ length: cols }, (_, i) => i);
      return makeCells(
        { cols, rows: 1, gx, gy: gx.map(() => 0), kind: gx.map(() => BAR) },
        seed,
        STRIKE,
      );
    };

    /**
     * How far through its OWN flight a piece is, 0 at home to 1 gone, for a
     * word that is `d` of the way through its scatter range. The first
     * STAGGER of the range is pieces setting off one after another; each
     * flight then lasts the remainder, so the last to leave is gone exactly
     * when the range ends.
     */
    const flight = (c: Cells, i: number, d: number) => {
      const t = (d - c.wait[i]) / (1 - STAGGER);
      return t <= 0 ? 0 : t >= 1 ? 1 : t;
    };

    /** A whole number of device pixels, from CSS px. */
    const px = (v: number) => Math.round(v * dpr);

    /**
     * The resting pieces, drawn once, so an untouched word is one blit. It is
     * drawn by the same tracePiece on the same whole device pixel origins as
     * every moving frame, so the blit and the piece by piece paint are the
     * same picture, and two instances of a letter are identical to the pixel.
     */
    const bake = (c: Cells) => {
      const w = c.cols * cellDev;
      const h = c.rows * cellDev;
      if (w < 1 || h < 1) return null;
      const el = document.createElement("canvas");
      el.width = w;
      el.height = h;
      const g = el.getContext("2d");
      if (!g) return null;
      g.fillStyle = c.colour;
      g.beginPath();
      for (let i = 0; i < c.n; i++) tracePiece(g, c.kind[i], c.gx[i] * cellDev, c.gy[i] * cellDev, cellDev);
      g.fill();
      return el;
    };

    const layout = () => {
      const stageBox = stage.getBoundingClientRect();
      const textBox = h1.getBoundingClientRect();
      // Clamped at 4, not 2: phones run at 2.625, 3 and 3.5, and drawing at
      // less than the screen's ratio leaves the browser to rescale the
      // canvas, which undoes every snapped edge below.
      dpr = Math.min(4, window.devicePixelRatio || 1);
      cssW = stageBox.width;
      cssH = stageBox.height;
      const bw = Math.round(cssW * dpr);
      const bh = Math.round(cssH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      /*
        The box the words are fitted to is the h1's, but its WIDTH is read
        from the h1's font size and not from its rendered text: globals.css
        sets that size as (the measure the words may take) / EM_WIDE, so
        multiplying back gives the measure exactly, whichever font the text
        happens to be in when this runs. The text's own width changes when
        the display face swaps in, and the module is a whole number of device
        pixels, so a few pixels either way could change every piece's size.
      */
      const width = (Number.parseFloat(getComputedStyle(h1).fontSize) || 0) * EM_WIDE;
      const left = textBox.left + textBox.width / 2 - stageBox.left - width / 2;
      if (width < 1 || cssH < 1) {
        words = [];
        strikes = [];
        sim = [];
        return;
      }
      // The module is the largest whole number of DEVICE pixels that fits
      // the widest word in the h1's box, so every piece and every gap sits on
      // one pitch and nothing is resampled. It costs under one module of
      // width against the box. At 360px wide it is 5 CSS px.
      cellDev = Math.max(1, Math.floor((width * dpr) / maxCols));
      cell = cellDev / dpr;
      words = layouts.map((l, i) => makeCells(l, i * 1000003, CHALK));
      const blockH = (words.length * CAP + (words.length - 1) * GAP_ROWS) * cell;
      // Snapped to whole device pixels, so a blit lands 1:1.
      const snap = (v: number) => Math.round(v * dpr) / dpr;
      let y = snap((cssH - blockH) / 2);
      strikes = words.map((w, i) => {
        // Each word is CENTRED in the box, matching the h1's text-align, so
        // the shorter words sit under the middle of the longest rather than
        // flush with its left edge.
        w.x0 = snap(left + (width - w.cols * cell) / 2);
        w.y0 = y;
        w.cache = bake(w);
        y += (CAP + GAP_ROWS) * cell;
        if (i > 1) return null;
        const s = buildStrike(w, 7700003 + i * 100003);
        s.x0 = w.x0 - STRIKE_OVER * cell;
        s.y0 = w.y0 + Math.floor(CAP / 2) * cell;
        s.cache = bake(s);
        return s;
      });
      sim = [...words, ...strikes.filter((s): s is Cells => s !== null)];

      /*
        The zoom anchor is the CENTRE OF ONE SQUARE: the middle module of the
        middle stroke of OBSESSION's middle letter, its middle S. The zoom
        ends when that one square covers the screen, so the screen turns
        white because a piece of the letter filled it, and the picture never
        has to change to get there.

        It used to anchor on the deepest point of the S and switch the pieces
        for solid rectangles on the way in, to close the gaps before they
        filled the screen. That switch is the change of shape Kai saw
        (2026-12-15), and with one square as the target there are no gaps to
        close: the gaps round it simply leave the screen.
      */
      const o = words[words.length - 1];
      const letters = layouts[layouts.length - 1].letters;
      const mid = letters[Math.floor((letters.length - 1) / 2)];
      const wantX = mid ? mid.at + (mid.cols - 1) / 2 : (o.cols - 1) / 2;
      const wantY = (CAP - 1) / 2;
      // The square nearest that module. For the S it is that module exactly.
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < o.n; i++) {
        if (o.kind[i] !== SQUARE) continue;
        const d = Math.hypot(o.gx[i] - wantX, o.gy[i] - wantY);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      ax = o.x0 + (o.gx[best] + 0.5) * cell;
      ay = o.y0 + (o.gy[best] + 0.5) * cell;
      // Half the square's own side, less its gap. It has to reach the
      // furthest screen edge each way; the margin keeps its soft edge off
      // screen too.
      const half = (cell * (1 - GAP)) / 2;
      scaleMax = (1.04 * Math.max(ax, cssW - ax, ay, cssH - ay)) / half;
    };

    /**
     * Where the timeline has each word, written onto the pieces themselves.
     * Both the paint and the pointer read it, so a piece cannot be drawn in
     * one place and pushed as though it were in another.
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
     * One step of the pointer simulation over every piece, returning the
     * largest velocity and displacement as MAXIMA rather than means: a mean
     * over three words while a cursor disturbs a few dozen pieces reads as
     * settled while the pieces under it are still visibly moving.
     */
    const simulate = (px: number | null, py: number | null) => {
      let motion = 0;
      let offset = 0;
      const reach = throwOf(cell);
      for (const w of sim) {
        // A word that has finished scattering is off the page, so it is not
        // drawn and there is nothing to disturb.
        if (w.scatter >= 1) {
          w.bent = false;
          continue;
        }
        /*
          THE ZOOM SCALES ABOUT THE ANCHOR, so the coordinates this simulation
          works in are not the ones the reader is pointing at. Map the cursor
          back through it, and divide the radius and the force by the same
          factor, so the wake keeps ONE SIZE ON SCREEN while the letter grows
          underneath it.
        */
        const s = w.zoom;
        const zx = px === null ? null : ax + (px - ax) / s;
        const zy = py === null ? null : ay + (py - ay) / s;
        // Loose pieces take a wider wake than a settled word, which is what
        // a cloud looks like when a hand passes through it.
        const r = (radiusOf(cell) * (1 + w.scatter)) / s;
        const r2 = r * r;
        // The push tapers out as the zoomed word calms, and the drawn offset
        // with it (see `calm`). `free` is 1 for the words that never zoom.
        const free = 1 - calm(s);
        const push = (radiusOf(cell) * PUSH * free) / s;
        /** Screen pixels per simulation pixel of offset, as it is drawn. */
        const seen = Math.max(1, s * free);
        let worst = 0;
        let worstV = 0;
        for (let i = 0; i < w.n; i++) {
          if (zx !== null && zy !== null && push > 0) {
            /*
              The throw the scroll has applied to THIS piece so far. It has to
              be in the distance, because that is where the piece is DRAWN:
              without it the pointer pushed pieces from the position they
              left, so running a cursor through the drifting cloud did nothing
              while the empty space the words came from stirred pieces a
              hundred pixels away.
            */
            const k = w.far[i] * reach * flight(w, i, w.scatter);
            const dx = w.x0 + w.gx[i] * cell + w.ox[i] * free + w.tx[i] * k - zx;
            const dy = w.y0 + w.gy[i] * cell + w.oy[i] * free + w.ty[i] * k - zy;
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

    /** How far a pointer's push has turned a piece, in radians. */
    const lean = (c: Cells, i: number) => ((c.ox[i] - c.oy[i]) / cell) * 0.12 * c.jitter[i];

    /**
     * A word PIECE BY PIECE, in DEVICE pixels, which is how it is drawn
     * whenever anything has moved it.
     *
     * Pieces that are still at home, unturned, go into one path on the same
     * whole pixel origins the resting blit uses, so a word that is only
     * partly disturbed keeps the rest of itself exactly as it was. Every
     * piece in flight is filled ON ITS OWN, at its own position, turn, size
     * and opacity: nothing here is drawn per letter or per row, so nothing
     * can leave as a clump.
     */
    const drawCells = (c: Cells, d: number) => {
      const reach = throwOf(cell);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = c.colour;
      ctx.beginPath();
      const loose: number[] = [];
      for (let i = 0; i < c.n; i++) {
        const t = d > 0 ? flight(c, i, d) : 0;
        if (t > 0 || lean(c, i) !== 0) {
          if (t < 1) loose.push(i);
          continue;
        }
        tracePiece(
          ctx,
          c.kind[i],
          Math.round((c.x0 + c.gx[i] * cell + c.ox[i]) * dpr),
          Math.round((c.y0 + c.gy[i] * cell + c.oy[i]) * dpr),
          cellDev,
        );
      }
      ctx.fill();
      for (const i of loose) {
        const t = flight(c, i, d);
        // Fast off the mark and slowing, so a piece visibly lets go.
        const k = c.far[i] * reach * t * (2 - t);
        const x = (c.x0 + c.gx[i] * cell + c.ox[i] + c.tx[i] * k) * dpr + cellDev / 2;
        const y = (c.y0 + c.gy[i] * cell + c.oy[i] + c.ty[i] * k) * dpr + cellDev / 2;
        // It shrinks a little, tumbles and fades as it goes.
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        tracePieceTurned(ctx, c.kind[i], x, y, cellDev * (1 - 0.3 * t), lean(c, i) + c.spin[i] * t);
        ctx.fill();
      }
      ctx.restore();
    };

    /** One blit if nothing has moved it, piece by piece if anything has. */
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
     * The zoom: THE SAME PIECES, LARGER, and nothing else.
     *
     * Each piece is traced by the same tracePiece as at rest, with its
     * module's corner and its size pushed through one scale about the anchor.
     * At scale 1 that is the resting picture to the pixel. There is no solid
     * pass, no swap from pieces to rectangles, no second grid: a square is a
     * square with its gap at 1x and at 200x, and a triangle is that triangle.
     * The last frame is white because the anchor's square, drawn exactly
     * like every other, has grown past all four edges of the screen.
     *
     * Pieces wholly off screen are skipped, which is nearly all of them once
     * the scale passes a few times: 137 pieces at rest, 43 at 5x, 3 at 60x
     * and 1 at the end, on a phone.
     */
    const drawZoom = (word: Cells, z: number) => {
      const s = word.zoom;
      const free = 1 - calm(s);
      const W = canvas.width;
      const H = canvas.height;
      // The anchor and the word's origin in device pixels. The origin is on
      // a whole pixel, as it is at rest.
      const cxd = ax * dpr;
      const cyd = ay * dpr;
      const x0 = px(word.x0);
      const y0 = px(word.y0);
      const size = cellDev * s;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = word.colour;
      // THE WASH (Kai, 2026-12-15, on the late zoom). From about 25x the
      // screen is a few huge squares with dark gaps between them, and near
      // the end one white square between two black bands. The pieces keep
      // their shape; the ground behind them fades to the word's own colour
      // instead, so the gaps close softly and the screen arrives at white
      // without the letter ever being redrawn as anything else.
      const t = Math.min(1, Math.max(0, (z - WASH_FROM) / (WASH_TO - WASH_FROM)));
      const wash = t * t * (3 - 2 * t);
      if (wash > 0) {
        ctx.globalAlpha = wash;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      ctx.beginPath();
      for (let i = 0; i < word.n; i++) {
        const x = cxd + (x0 + word.gx[i] * cellDev + word.ox[i] * free * dpr - cxd) * s;
        if (x >= W || x + size <= 0) continue;
        const y = cyd + (y0 + word.gy[i] * cellDev + word.oy[i] * free * dpr - cyd) * s;
        if (y >= H || y + size <= 0) continue;
        const turn = lean(word, i) * free;
        if (turn === 0) tracePiece(ctx, word.kind[i], x, y, size);
        else tracePieceTurned(ctx, word.kind[i], x + size / 2, y + size / 2, size, turn);
      }
      ctx.fill();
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
          drawZoom(word, z);
          return;
        }
        draw(word, scattering);
        // The two struck words, and not the third. That is the argument. The
        // strike goes over the letters it crosses, and comes apart with them.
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
