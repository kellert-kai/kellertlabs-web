"use client";

import { useEffect, useRef } from "react";

import { helixOpen, helixX } from "@/lib/flock";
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
 * ARRIVAL (Kai, 2026-12-13). On home a title is shed by THE FLOCK's helix
 * (components/flock-canvas.tsx, lib/flock.ts): as the reader scrolls the
 * title up the screen, its cells appear on the helix in its lane down the
 * right edge, each on its own beat, and leave it for their places in the
 * word, complete by mid screen. Where a cell is on that journey is a pure
 * function of the scroll position, so scrolling back returns them to the
 * helix; the helix itself turns on time. The canvas element is therefore larger than its wrapper:
 * `lift` taller, and for a title as wide as the screen. Off home there is no
 * flock and no arrival. No faint copy of the word is ever left standing.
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
    const MIN_CELL = 2.4;
    /*
      A section title is far smaller than the wordmark (30px of cap height on
      a phone), so it takes a finer grid, and its blocks are a MAJORITY vote
      and not an OR. At a 4 to 1 coarsening an OR thickens every stroke by up
      to three source columns a side, which closed the gaps between letters:
      the I and B of LIBRARY ran together on Kai's phone (2026-12-13).
    */
    const MIN_TITLE_CELL = 1.9;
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
    /** Per cell, 0 to 1: how late it leaves the line. */
    let late = new Float32Array(0);
    let ox = new Float32Array(0);
    let oy = new Float32Array(0);
    let vx = new Float32Array(0);
    let vy = new Float32Array(0);
    let step = 1;

    const buildGrid = (nextStep: number) => {
      step = nextStep;
      gCols = Math.ceil(cols / step);
      gRows = Math.ceil(rows / step);
      ink = [];
      for (let gy = 0; gy < gRows; gy++) {
        for (let gx = 0; gx < gCols; gx++) {
          let on = 0;
          let seen = 0;
          for (let sy = 0; sy < step; sy++) {
            const y = gy * step + sy;
            if (y >= rows) break;
            for (let sx = 0; sx < step; sx++) {
              const x = gx * step + sx;
              if (x >= cols) break;
              seen++;
              on += cells[y * cols + x];
            }
          }
          if (title ? on * 2 >= seen && on > 0 : on > 0) ink.push(gy * gCols + gx);
        }
      }
      ox = new Float32Array(ink.length);
      oy = new Float32Array(ink.length);
      vx = new Float32Array(ink.length);
      vy = new Float32Array(ink.length);
      jitter = new Float32Array(ink.length);
      late = new Float32Array(ink.length);
      for (let n = 0; n < ink.length; n++) {
        // A hash, not Math.random(), so a cell behaves identically on every
        // resize and every visit. Gives each cell its own throw weight, which
        // is what stops the disturbance looking like a clean circle.
        let h = (ink[n] * 2654435761) >>> 0;
        h ^= h >>> 15;
        h = (h * 2246822519) >>> 0;
        jitter[n] = 0.55 + (((h >>> 9) & 1023) / 1023) * 0.9;
        // High bits of a second round: the low bits of the first line up in
        // columns across the screen.
        h ^= h >>> 13;
        h = (h * 2654435761) >>> 0;
        late[n] = ((h >>> 11) & 1023) / 1023;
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
    /** The band above the word that loose cells wait in; 0 under reduced motion. */
    let lift = 0;
    /** 0 loose, 1 formed. */
    let arrive = 1;
    /*
      On home the cells come off THE FLOCK's helix (lib/flock.ts,
      components/flock-canvas.tsx), which is pinned to the screen. These
      place this canvas on the screen so a cell can be put on the helix: the
      canvas's top and left on screen, the scroll position, and the screen's
      width. Refreshed every paint.
    */
    let screenTop = 0;
    let screenLeft = 0;
    let screenW = 0;
    let scrolled = 0;
    /** KELLERT's centre on screen, where the helix closes into one line. */
    let nameX = 0;
    let nameY = Number.POSITIVE_INFINITY;
    let dpr = 1;

    const arrival = () => {
      if (!lift) return 1;
      const vh = window.innerHeight;
      const a = (vh * 0.98 - host.getBoundingClientRect().top) / (vh * 0.55);
      return Math.min(1, Math.max(0, a));
    };

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      // Only where there is a flock to come from: the home page.
      lift = still.matches || !document.querySelector(".flock")
        ? 0
        : Math.round(Math.min(420, window.innerHeight * 0.45));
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
      padT = pad + lift;
      cssH = gRows * cell + padT + pad;
      canvas.style.left = `${shiftX}px`;
      canvas.style.top = `${-lift}px`;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      arrive = arrival();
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

    /*
      Where cell n is on its way in, as an offset from home, into ax/ay, with
      `away` 1 while it is loose and 0 once home. Each cell runs the journey
      on its own beat (`late`), which is what strings them along the spiral
      as a line instead of moving them as one sheet: loose and floating, then
      drawn onto the spiral, down it, and off its end to its place.
    */
    let ax = 0;
    let ay = 0;
    let away = 0;
    let shown = 1;
    const smooth = (v: number) => {
      const c = Math.min(1, Math.max(0, v));
      return c * c * (3 - 2 * c);
    };
    const place = (n: number, homeX: number, homeY: number, T: number) => {
      const t = Math.min(1, Math.max(0, arrive * 1.7 - late[n] * 0.7));
      // Down the lower part of the band only, the open page between two
      // sections, so no cell crosses the tiles or books above.
      const sy = (0.5 + 0.5 * t) * (padT + gRows * cell * 0.5);
      // Off one strand or the other, so the title draws from both.
      const hy = screenTop + sy;
      const hx = helixX(hy, scrolled, screenW, T, n & 1);
      // Near KELLERT the helix has left its lane for the name's centre.
      const sx = nameX + (hx - nameX) * helixOpen(hy, nameY, window.innerHeight) - screenLeft;
      const off = smooth((t - 0.3) / 0.7);
      ax = (sx + (homeX - sx) * off) - homeX;
      ay = (sy + (homeY - sy) * off) - homeY;
      away = 1 - off;
      // Unseen while it is still part of the line; it shows as it leaves.
      shown = smooth((t - 0.22) / 0.3);
    };
    const locate = () => {
      const r = canvas.getBoundingClientRect();
      screenTop = r.top;
      screenLeft = r.left;
      screenW = document.documentElement.clientWidth;
      scrolled = window.scrollY;
      const name = document.querySelector(".thread-zone .wordmark")?.getBoundingClientRect();
      nameX = name ? name.left + name.width / 2 : screenW / 2;
      nameY = name ? name.top + name.height / 2 : Number.POSITIVE_INFINITY;
    };

    const paint = () => {
      const dot = Math.max(1, cell * 0.72);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = inkColour();
      const T = performance.now() / 1000;
      if (arrive < 1) locate();
      for (let n = 0; n < ink.length; n++) {
        const i = ink[n];
        const gx = i % gCols;
        const gy = (i - gx) / gCols;
        const homeX = padL + gx * cell;
        const homeY = padT + gy * cell;
        const thrown = Math.abs(ox[n]) + Math.abs(oy[n]);
        const dispersed = Math.min(1, thrown / (cell * 10));
        // Thrown cells dim slightly, which is what reads as the word dissolving
        // rather than merely rearranging.
        let alpha = 1 - dispersed * 0.45;
        if (arrive < 1) {
          place(n, homeX, homeY, T);
          alpha *= shown * (1 - 0.35 * away);
        } else {
          ax = 0;
          ay = 0;
        }
        ctx.globalAlpha = alpha;
        ctx.fillRect(homeX + ax + ox[n], homeY + ay + oy[n], dot, dot);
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

      const loose = arrive < 1;
      const T = performance.now() / 1000;
      if (loose) locate();
      for (let n = 0; n < ink.length; n++) {
        const i = ink[n];
        const gx = i % gCols;
        const gy = (i - gx) / gCols;
        const homeX = padL + gx * cell;
        const homeY = padT + gy * cell;

        if (cx !== null) {
          // Measured from where the cell is DRAWN, journey included, or a
          // pointer through the loose cells would stir the empty title.
          if (loose) place(n, homeX, homeY, T);
          else ax = ay = 0;
          const qx = homeX + ax + ox[n] - px;
          const qy = homeY + ay + oy[n] - py;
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
      if (visible && (moving || (bent && cx === null) || loose)) {
        // Loose cells float on time, so the loop runs while they are on screen.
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
    // While the cells are loose they are in the band above the title, outside
    // the host, so the pointer is followed across the window instead.
    const onWindowMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !interactive() || !visible) return;
      if (arrive < 1) {
        cx = e.clientX;
        cy = e.clientY;
        wake();
      } else if (cx !== null && !host.matches(":hover")) {
        cx = null;
        cy = null;
        wake();
      }
    };
    const onWindowTouch = (e: TouchEvent) => {
      if (arrive < 1 && visible) onTouch(e);
    };
    // A parked cursor plus a scrolling page is a moving cursor as far as the
    // canvas is concerned, and no pointer event is fired for it.
    let pending = 0;
    const onScroll = () => {
      if (cx !== null) wake();
      // The palette and the arrival both change with scroll; repaint only
      // when the ink or the arrival does, once a frame.
      const now = inkColour();
      const a = arrival();
      if (now !== lastInk || a !== arrive) {
        lastInk = now;
        arrive = a;
        if (a < 1) wake();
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
    // The canvas, not the wrapper: it includes the band the loose cells float in.
    io.observe(canvas);

    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);
    host.addEventListener("touchstart", onTouch, { passive: true });
    host.addEventListener("touchmove", onTouch, { passive: true });
    host.addEventListener("touchend", onTouchEnd, { passive: true });
    host.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onWindowMove, { passive: true });
    window.addEventListener("touchstart", onWindowTouch, { passive: true });
    window.addEventListener("touchmove", onWindowTouch, { passive: true });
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
      window.removeEventListener("pointermove", onWindowMove);
      window.removeEventListener("touchstart", onWindowTouch);
      window.removeEventListener("touchmove", onWindowTouch);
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
