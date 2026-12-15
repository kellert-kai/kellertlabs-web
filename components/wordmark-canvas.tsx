"use client";

import { useEffect, useRef } from "react";

import { TITLES, type TitleName } from "@/lib/titles";
import { WORDMARK } from "@/lib/wordmark";

/** Unpack a mask to a flat Uint8Array of 0/1, row-major, LSB first. */
function unpack(m: { cols: number; rows: number; mask: string }): Uint8Array {
  const bin = atob(m.mask);
  const cells = new Uint8Array(m.cols * m.rows);
  for (let i = 0; i < cells.length; i++) {
    cells[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
  }
  return cells;
}

/*
  THE LOGO'S SHAPES, NOT DOTS (Kai, 2026-12-15: "Instead of made out of dots
  can we make it out of the shapes of logo tightly packed"). Every cell of the
  word is now one piece cut from the KL mark's vocabulary: its square, its
  right triangles, and its bars. A cell is read as four quarters of the mask:
  - all four inked: a solid piece, chosen by the cell's hash from the square,
    a square split into two triangles (either diagonal), or two bars (either
    way), so a stroke reads as the mark's blocks packed tight;
  - three inked: the right triangle that fills them, which is what lets a
    diagonal like the K's run clean instead of stepping;
  - two side by side: a half bar; two corner to corner: a triangle;
  - one: the mark's small square in that quarter.
  Each shape is in unit cell coordinates, already inset by the gap that
  separates neighbouring pieces, and is a list of polygons.
*/
const GAP = 0.14;
const A = GAP / 2;
const Z = 1 - GAP / 2;
const M0 = 0.5 - GAP / 4;
const M1 = 0.5 + GAP / 4;
type Poly = readonly number[];
const SHAPES: readonly (readonly Poly[])[] = [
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

/** A cell's hash, so its piece and its throw are the same on every visit. */
function hash(i: number): number {
  let h = (i * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = (h * 2246822519) >>> 0;
  return (h >>> 9) & 1023;
}

/**
 * The dot-matrix wordmark, disturbed by the pointer.
 *
 * The lazy half. The mask, the cell loop and the simulation all live here;
 * components/wordmark-mount.tsx is the only thing the entry bundle pays for.
 *
 * MOTION IS CAUSED. The word sits solid and silent until a pointer crosses it,
 * scatters the cells it passes, and lets them spring back behind it. Nothing
 * loops, nothing drifts, and the rAF loop STOPS as soon as every cell has
 * settled, so an idle page runs no frames at all. That is the difference
 * between an instrument that responds and a decoration that animates, which is
 * the line DESIGN.md draws.
 *
 * NO ARRIVAL (Kai, 2026-12-14). On home the titles used to be shed by the
 * flock's helix, cell by cell, as they scrolled up. Kai dropped the helix
 * for a plain page, so every title now simply rests
 * as its word, on every page. No faint copy of the word is ever left standing.
 *
 * It rests solid rather than scattered on purpose: this is the studio's name,
 * and a visitor who never moves a mouse over it, or cannot, should still read
 * it. Reduced motion and pointerless devices get exactly that and nothing else.
 */
export function WordmarkCanvas({ title }: { title?: TitleName } = {}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const host = wrap.closest<HTMLElement>(".wordmark, .dot-title") ?? wrap;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");

    const source = title ? TITLES[title] : WORDMARK;
    const cells = unpack(source);
    const { cols, rows } = source;

    /*
      The canvas is BIGGER than the word, by PAD_CELLS on every side, because
      scattered cells travel outward and a canvas sized to the artwork clips
      them: the effect then runs perfectly and cannot be seen.
    */
    const PAD_CELLS = 15;
    /*
      The grid COARSENS on narrow screens. The mask is 333 cells wide, which on
      a 375px phone is 1.1px per cell, and the dot texture that is the whole
      point disappears into solid type. Blocks are OR'd rather than sampled, so
      thin strokes thicken slightly instead of dropping out.
    */
    const MIN_CELL = 5.5;
    /*
      Raised from 2.4 for the logo shapes (2026-12-15): a triangle or a pair
      of bars needs about 5px to read as one, on a phone as on a desktop.
    */
    /*
      A section title is far smaller than the wordmark (30px of cap height on
      a phone), so it takes a finer grid, and its blocks are a MAJORITY vote
      and not an OR. At a 4 to 1 coarsening an OR thickens every stroke by up
      to three source columns a side, which closed the gaps between letters:
      the I and B of LIBRARY ran together on Kai's phone (2026-12-13).
    */
    const MIN_TITLE_CELL = 5.5;
    /*
      Raised from 1.9 with the shapes. Each cell is now judged by its four
      quarters, each a majority vote, so the letter gaps stay open.
    */
    /** Below this screen width the wordmark spans the screen, not the column. */
    const PHONE = 640;

    /*
      Simulation, tuned against captures of both states rather than by feel.

      The two that matter are a CURSOR SWEPT across the word, which should tear
      a letter into particles and leave a wake healing behind it, and a CURSOR
      PARKED in the word, which settles to a standing void with the matrix piled
      at its edges. The first pass was radius 16 and push 0.9, which was stable
      and correct and produced a barely visible smear: measured, not felt, is
      the only way to tell those apart.

      RADIUS_CELLS is in CELLS, not pixels, so the field keeps its proportion to
      the word when the grid coarsens on a narrow screen.

      Note that a parked cursor always reaches equilibrium however hard it
      pushes, because the falloff sends the force to zero at the rim while the
      spring's pull keeps growing, so the two always cross. There is no setting
      here that produces a cell trapped in a limit cycle, which is what would
      otherwise stop the loop from ever sleeping.
    */
    const RADIUS_CELLS = 26;
    const PUSH = 1.35;
    const SPRING = 0.055;
    const DAMP = 0.86;
    /**
     * When the loop may sleep, in CSS pixels, tested against the single most
     * disturbed cell rather than an average.
     *
     * Two thresholds because a spring's velocity passes through zero at the top
     * of every swing: a velocity-only test can stop the loop at the turning
     * point with the word still bent. And a maximum rather than a mean because
     * a mean is taken over every cell in the word while a pointer disturbs only
     * a few hundred of them, so it reads as "settled" while the cells under the
     * cursor are still visibly moving.
     */
    const REST_V = 0.05;
    const REST_D = 0.15;

    // Annotated, because WORDMARK is `as const` so cols/rows are literal types
    // and these are reassigned when the grid coarsens.
    let gCols: number = cols;
    let gRows: number = rows;
    let ink: number[] = [];
    let jitter = new Float32Array(0);
    let ox = new Float32Array(0);
    let oy = new Float32Array(0);
    let vx = new Float32Array(0);
    let vy = new Float32Array(0);
    let step = 1;

    /** Which of SHAPES each inked cell draws. */
    let kind = new Uint8Array(0);

    const buildGrid = (nextStep: number) => {
      step = nextStep;
      gCols = Math.ceil(cols / step);
      gRows = Math.ceil(rows / step);
      ink = [];
      const kinds: number[] = [];
      const half = Math.max(1, step >> 1);
      // How much of one quarter of a cell the mask inks, 0 to 1.
      const cover = (x0: number, x1: number, y0: number, y1: number) => {
        let on = 0;
        let seen = 0;
        for (let y = y0; y < Math.min(y1, rows); y++) {
          for (let x = x0; x < Math.min(x1, cols); x++) {
            seen++;
            on += cells[y * cols + x];
          }
        }
        return seen ? on / seen : 0;
      };
      for (let gy = 0; gy < gRows; gy++) {
        for (let gx = 0; gx < gCols; gx++) {
          const x0 = gx * step;
          const y0 = gy * step;
          const xm = step > 1 ? x0 + half : x0 + 1;
          const ym = step > 1 ? y0 + half : y0 + 1;
          const tl = cover(x0, xm, y0, ym) >= 0.5;
          const tr = step > 1 ? cover(xm, x0 + step, y0, ym) >= 0.5 : tl;
          const bl = step > 1 ? cover(x0, xm, ym, y0 + step) >= 0.5 : tl;
          const br = step > 1 ? cover(xm, x0 + step, ym, y0 + step) >= 0.5 : tl;
          const n = +tl + +tr + +bl + +br;
          if (!n) continue;
          const i = gy * gCols + gx;
          let k: number;
          if (n === 4) k = [0, 0, 1, 2, 3, 4][hash(i) % 6];
          else if (n === 3) k = !tl ? 5 : !tr ? 6 : !bl ? 7 : 8;
          else if (n === 2) {
            if (tl && bl) k = 9;
            else if (tr && br) k = 10;
            else if (tl && tr) k = 11;
            else if (bl && br) k = 12;
            else k = tl ? 13 : 14;
          } else k = tl ? 15 : tr ? 16 : bl ? 17 : 18;
          ink.push(i);
          kinds.push(k);
        }
      }
      kind = Uint8Array.from(kinds);
      ox = new Float32Array(ink.length);
      oy = new Float32Array(ink.length);
      vx = new Float32Array(ink.length);
      vy = new Float32Array(ink.length);
      jitter = new Float32Array(ink.length);
      for (let n = 0; n < ink.length; n++) {
        // A hash, not Math.random(), so a cell behaves identically on every
        // resize and every visit. Gives each cell its own throw weight, which
        // is what stops the disturbance looking like a clean circle.
        jitter[n] = 0.55 + (hash(ink[n] + 7) / 1023) * 0.9;
      }
    };

    let cssW = 0;
    let cssH = 0;
    let cell = 0;
    let pad = 0;
    /** Where the word's first cell sits in the canvas. */
    let padL = 0;
    /** The canvas's left edge, relative to its wrapper. */
    let shiftX = 0;
    let padT = 0;
    let dpr = 1;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      if (title) {
        /*
          A section title (Kai, 2026-12-09): sized by its cap height,
          --dot-cap on the host, capped so the word fits the column, and set
          flush left. The canvas hangs out by its padding on every side so
          scattered cells are not clipped, while the host keeps exactly the
          word's height in the flow.
        */
        const want_cap = Number.parseFloat(getComputedStyle(host).getPropertyValue("--dot-cap")) || 48;
        const cap = Math.min(want_cap, (host.clientWidth * rows) / cols);
        const raw = cap / rows;
        const want = Math.max(1, Math.ceil(MIN_TITLE_CELL / raw));
        if (want !== step || ink.length === 0) buildGrid(want);
        cell = raw * step;
        pad = cell * PAD_CELLS;
        const wordW = gCols * cell + pad * 2;
        wrap.style.width = `${Math.round(wordW)}px`;
        wrap.style.height = `${Math.round(gRows * cell + pad * 2)}px`;
        // The canvas runs the width of the screen, so loose cells can wait
        // anywhere across it, and it STOPS AT THE SCREEN'S RIGHT EDGE. It
        // used to run a padding past it, and so did the wrapper, which made
        // the page wider than the phone: Android Chrome zoomed out to fit,
        // leaving a white strip down the right and the top bar adrift (Kai,
        // 2026-12-14). Cells thrown past the edge are off screen anyway.
        const left = host.getBoundingClientRect().left;
        const vw = document.documentElement.clientWidth;
        padL = Math.max(pad, left);
        cssW = vw - left + padL;
        wrap.style.width = `${Math.round(Math.min(wordW, vw - left + pad))}px`;
        wrap.style.left = `${-pad}px`;
        wrap.style.top = `${-pad}px`;
        host.style.height = `${Math.round(gRows * cell)}px`;
        shiftX = pad - padL;
      } else {
      const vw = document.documentElement.clientWidth;
      if (vw < PHONE) {
        /*
          On a phone KELLERT breaks out of the column and spans the screen
          less a slim edge (Kai, 2026-12-14: "Kellert needs to stretch
          further across"). Inside the column, with fifteen cells of padding
          a side, it took about 79% of a 412px screen; now about 93%. The
          canvas is the full screen wide and starts at its left edge, so it
          never makes the page wider.
        */
        const edge = Math.round(Math.max(12, vw * 0.035));
        const span = vw - edge * 2;
        const want = Math.max(1, Math.ceil(MIN_CELL / (span / cols)));
        if (want !== step || ink.length === 0) buildGrid(want);
        cell = span / gCols;
        pad = cell * PAD_CELLS;
        padL = edge;
        cssW = vw;
        shiftX = -r.left;
      } else {
      cssW = r.width;
      const raw = cssW / (cols + PAD_CELLS * 2);
      const want = Math.max(1, Math.ceil(MIN_CELL / raw));
      if (want !== step || ink.length === 0) buildGrid(want);
      cell = cssW / (gCols + PAD_CELLS * 2);
      pad = cell * PAD_CELLS;
      padL = pad;
      shiftX = 0;
      }
      wrap.style.height = `${Math.round(gRows * cell + pad * 2)}px`;
      }
      padT = pad;
      cssH = gRows * cell + padT + pad;
      canvas.style.left = `${shiftX}px`;
      canvas.style.top = "0px";
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      const bw = Math.round(cssW * dpr);
      const bh = Math.round(cssH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    /*
      Pointer position in CLIENT space, null when it is not over the wordmark.
      Client rather than canvas space because the page scrolls under a cursor
      that is not itself moving, and a canvas-space position captured at
      pointermove goes stale the moment it does.
    */
    let cx: number | null = null;
    let cy: number | null = null;
    let visible = true;
    let raf = 0;

    /*
      The cells are drawn in the page's CURRENT chalk, not a constant. By the
      time a reader reaches this wordmark the scroll fade has taken the palette
      to white, so chalk means near-black here. Mixed in sRGB from --bg, which
      is a plain number, rather than parsed from the color-mix() the page uses,
      because canvas colour parsing is the one place that string could fail.
    */
    const inkColour = () => {
      const bg = Math.min(1, Math.max(0, Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--bg"),
      ) || 0));
      const mix = (a: number, b: number) => Math.round(a + (b - a) * bg);
      return `rgb(${mix(242, 8)}, ${mix(244, 9)}, ${mix(245, 10)})`;
    };
    let lastInk = "";

    const paint = () => {
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = inkColour();
      /*
        Pieces at home go into one path and one fill. A thrown piece dims a
        little, which reads as the word coming apart rather than merely
        rearranging, and turns with its throw, so it tumbles like a loose
        block; those are filled one by one.
      */
      ctx.globalAlpha = 1;
      ctx.beginPath();
      const loose: number[] = [];
      for (let n = 0; n < ink.length; n++) {
        if (Math.abs(ox[n]) + Math.abs(oy[n]) > 0.3) {
          loose.push(n);
          continue;
        }
        const i = ink[n];
        const gx = i % gCols;
        const x = padL + gx * cell;
        const y = padT + ((i - gx) / gCols) * cell;
        for (const p of SHAPES[kind[n]]) {
          ctx.moveTo(x + p[0] * cell, y + p[1] * cell);
          for (let j = 2; j < p.length; j += 2) ctx.lineTo(x + p[j] * cell, y + p[j + 1] * cell);
          ctx.closePath();
        }
      }
      ctx.fill();
      for (const n of loose) {
        const i = ink[n];
        const gx = i % gCols;
        const x = padL + gx * cell + ox[n] + cell / 2;
        const y = padT + ((i - gx) / gCols) * cell + oy[n] + cell / 2;
        const thrown = Math.abs(ox[n]) + Math.abs(oy[n]);
        ctx.globalAlpha = 1 - Math.min(1, thrown / (cell * 10)) * 0.45;
        const turn = ((ox[n] - oy[n]) / cell) * 0.12 * jitter[n];
        const c = Math.cos(turn) * cell;
        const sn = Math.sin(turn) * cell;
        ctx.beginPath();
        for (const p of SHAPES[kind[n]]) {
          for (let j = 0; j < p.length; j += 2) {
            const u = p[j] - 0.5;
            const v = p[j + 1] - 0.5;
            const X = x + u * c - v * sn;
            const Y = y + u * sn + v * c;
            if (j) ctx.lineTo(X, Y);
            else ctx.moveTo(X, Y);
          }
          ctx.closePath();
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = () => {
      raf = 0;
      const r = cell * RADIUS_CELLS;
      const r2 = r * r;
      const push = cell * PUSH;
      let motion = 0;
      let offset = 0;

      let px = 0;
      let py = 0;
      if (cx !== null && cy !== null) {
        const b = canvas.getBoundingClientRect();
        px = cx - b.left;
        py = cy - b.top;
      }

      for (let n = 0; n < ink.length; n++) {
        const i = ink[n];
        const gx = i % gCols;
        const gy = (i - gx) / gCols;
        const homeX = padL + gx * cell;
        const homeY = padT + gy * cell;

        if (cx !== null) {
          const qx = homeX + ox[n] - px;
          const qy = homeY + oy[n] - py;
          const d2 = qx * qx + qy * qy;
          if (d2 < r2) {
            const d = Math.sqrt(d2) || 0.0001;
            // Falloff squared: a soft edge, so the disturbance has no rim.
            const f = (1 - d / r) ** 2 * push * jitter[n];
            vx[n] += (qx / d) * f;
            vy[n] += (qy / d) * f;
          }
        }

        vx[n] = (vx[n] - ox[n] * SPRING) * DAMP;
        vy[n] = (vy[n] - oy[n] * SPRING) * DAMP;
        ox[n] += vx[n];
        oy[n] += vy[n];
        const v = Math.abs(vx[n]) + Math.abs(vy[n]);
        if (v > motion) motion = v;
        const o = Math.abs(ox[n]) + Math.abs(oy[n]);
        if (o > offset) offset = o;
      }

      paint();

      /*
        Sleep as soon as nothing is CHANGING. An idle page must not hold a rAF
        loop open, and a cursor parked motionless inside the wordmark is an idle
        page: the cells reach equilibrium against a force that is not moving and
        every frame after that draws the same picture. Both things that can
        change it, the cursor moving and the page scrolling under it, wake the
        loop themselves.
      */
      const moving = motion > REST_V;
      const bent = offset > REST_D;
      if (visible && (moving || (bent && cx === null))) {
        raf = requestAnimationFrame(tick);
      } else if (!moving && !bent && cx === null) {
        // Snap the residue away on the last frame. The spring leaves a couple
        // of tenths of a pixel behind when the loop stops, invisible on its own
        // but enough that the word never returns to exactly the shape it was
        // served in. One clear and one repaint makes the resting state
        // genuinely identical every time.
        settle();
      }
    };

    const wake = () => {
      if (!raf && visible) raf = requestAnimationFrame(tick);
    };

    const interactive = () => fine.matches && !still.matches;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !interactive()) return;
      cx = e.clientX;
      cy = e.clientY;
      wake();
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cx = null;
      cy = null;
      wake();
    };
    // Touch, since 2026-12-09 (Kai): a finger drags through the cells as a
    // cursor does. Passive, and touch events keep coming while the page
    // scrolls, so scrolling stays native.
    const onTouch = (e: TouchEvent) => {
      if (still.matches) return;
      const t = e.touches[0];
      if (!t) return;
      cx = t.clientX;
      cy = t.clientY;
      wake();
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length) return;
      cx = null;
      cy = null;
      wake();
    };
    // A parked cursor plus a scrolling page is a moving cursor as far as the
    // canvas is concerned, and no pointer event is fired for it.
    let pending = 0;
    const onScroll = () => {
      if (cx !== null) wake();
      // The palette changes with scroll; repaint only when the ink does,
      // once a frame.
      const now = inkColour();
      if (now !== lastInk) {
        lastInk = now;
        if (!pending && !raf) {
          pending = requestAnimationFrame(() => {
            pending = 0;
            paint();
          });
        }
      }
    };

    /** Reset to the resting word, cells home and pointer forgotten. */
    const settle = () => {
      ox.fill(0); oy.fill(0); vx.fill(0); vy.fill(0);
      cx = null; cy = null;
      paint();
    };

    resize();
    paint();
    host.dataset.canvas = "ready";

    const ro = new ResizeObserver(() => {
      resize();
      settle();
    });
    ro.observe(title ? host : wrap);

    // Never simulate off screen.
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
      },
      { rootMargin: "120px" },
    );
    // The canvas, not the wrapper: it includes the padding scattered cells use.
    io.observe(canvas);

    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("touchstart", onTouch, { passive: true });
    host.addEventListener("touchmove", onTouch, { passive: true });
    host.addEventListener("touchend", onTouchEnd, { passive: true });
    host.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    still.addEventListener("change", settle);
    fine.addEventListener("change", settle);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(pending);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("touchstart", onTouch);
      host.removeEventListener("touchmove", onTouch);
      host.removeEventListener("touchend", onTouchEnd);
      host.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchend", onTouchEnd);
      still.removeEventListener("change", settle);
      fine.removeEventListener("change", settle);
      delete host.dataset.canvas;
      if (title) host.style.height = "";
    };
  }, [title]);

  return (
    <div ref={wrapRef} className={title ? "dot-title-canvas" : "wordmark-canvas"} aria-hidden="true">
      <canvas ref={canvasRef} className="pointer-events-none absolute block" />
    </div>
  );
}
