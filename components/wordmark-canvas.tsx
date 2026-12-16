"use client";

import { useEffect, useRef } from "react";

import { CAP, layoutWord } from "@/lib/block-font";
import { hash01, tracePiece, tracePieceTurned } from "@/lib/logo-shapes";
import { TITLES, type TitleName } from "@/lib/titles";
import { mountTitleGlass, type TitleGlass } from "@/components/title-glass";
import { WORDMARK } from "@/lib/wordmark";

/**
 * The wordmark and the section titles, built from the KL mark's pieces and
 * disturbed by the pointer.
 *
 * The lazy half. The letters, the piece loop and the simulation all live here;
 * components/wordmark-mount.tsx is the only thing the entry bundle pays for.
 *
 * THE LETTERS are the hand built block alphabet in lib/block-font.ts, the
 * same one the opening words use (Kai, 2026-12-15: "make all the letters
 * symmetrical ... Perfectly built"). They used to be the display face baked
 * to a mask and coarsened to a grid at run time, which is where the lopsided
 * letters came from. Nothing is sampled now: a word is the same pieces at
 * every size, each on its own module.
 *
 * MOTION IS CAUSED. The word sits solid and silent until a pointer crosses it,
 * scatters the pieces it passes, and lets them spring back behind it. Nothing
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

    const word = layoutWord(title ? TITLES[title].word : WORDMARK.word);
    const { cols, gx, gy, kind } = word;
    const count = gx.length;

    /*
      The canvas is BIGGER than the word on every side, because scattered
      pieces travel outward and a canvas sized to the artwork clips them: the
      effect then runs perfectly and cannot be seen. At least this many CSS
      px, or `PAD_CELLS` modules where the modules are large.
    */
    const PAD_MIN = 40;
    const PAD_CELLS = 1.5;
    /** The share of its column KELLERT spans, from a tablet up. */
    const SPAN = 0.96;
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

      The radius is a base plus a share of the module, so the field keeps
      about one size on screen from a 6px title module to KELLERT's 34px one,
      while still clearing a few pieces of the largest.

      Note that a parked cursor always reaches equilibrium however hard it
      pushes, because the falloff sends the force to zero at the rim while the
      spring's pull keeps growing, so the two always cross. There is no setting
      here that produces a cell trapped in a limit cycle, which is what would
      otherwise stop the loop from ever sleeping.
    */
    const radiusOf = (c: number) => 44 + c * 2.6;
    /** Push per frame, as a fraction of the radius. */
    const PUSH = 0.05;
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

    const ox = new Float32Array(count);
    const oy = new Float32Array(count);
    const vx = new Float32Array(count);
    const vy = new Float32Array(count);
    // A hash, not Math.random(), so a piece behaves identically on every
    // resize and every visit. Gives each piece its own throw weight, which
    // is what stops the disturbance looking like a clean circle.
    const jitter = Float32Array.from({ length: count }, (_, n) => 0.55 + hash01(n * 2 + 7) * 0.9);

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
    /*
      A title sits on its own pane of glass (Kai, 2026-12-16; see
      components/title-glass.ts). The word is inset in the pane by `ins` on
      every side, and the pane fills the word plus that inset, so it never
      runs past the column on a phone.
    */
    // A title inside a frosted panel (data-bare; Kai, 2026-12-17: "Move the
    // word The Library into the frosted glass panel") has no pane of its own.
    const bare = host.hasAttribute("data-bare");
    const glass: TitleGlass | null = title && !bare ? mountTitleGlass(host) : null;
    let ins = 0;

    const resize = () => {
      const r = wrap.getBoundingClientRect();
      // Up to 3, not 2: most Android phones run at 2.625 or 3, and a 2x
      // canvas rescaled by the browser loses the whole pixel edges below.
      dpr = Math.min(3, window.devicePixelRatio || 1);
      /*
        Everything that places a piece is a whole number of DEVICE pixels:
        the module, the word's origin and the canvas itself. A module of 5.8
        device pixels would give every piece a different soft edge and gaps
        that wander between one pixel and two; on whole pixels every square
        is the same square. It costs under one device pixel a module.
      */
      const snap = (v: number) => Math.round(v * dpr) / dpr;
      const fit = (width: number) => Math.max(1, Math.floor((width * dpr) / cols)) / dpr;
      const vw = document.documentElement.clientWidth;
      if (title) {
        /*
          A section title (Kai, 2026-12-09): sized by its cap height,
          --dot-cap on the host, capped so the word fits the column, and set
          flush left. The canvas hangs out by its padding on every side so
          scattered pieces are not clipped, while the host keeps exactly the
          word's height in the flow.
        */
        const want_cap = Number.parseFloat(getComputedStyle(host).getPropertyValue("--dot-cap")) || 48;
        // The inset follows the cap: about 0.6 of it, 16px at the least.
        ins = bare ? 0 : snap(Math.max(16, Math.min(40, want_cap * 0.6)));
        cell = fit(Math.min((want_cap * cols) / CAP, host.clientWidth - ins * 2));
        pad = snap(Math.max(PAD_MIN, cell * PAD_CELLS));
        const wordW = cols * cell + pad * 2 + ins * 2;
        wrap.style.height = `${Math.round(CAP * cell + pad * 2 + ins * 2)}px`;
        // The canvas runs the width of the screen, so loose pieces can go
        // anywhere across it, and it STOPS AT THE SCREEN'S RIGHT EDGE. It
        // used to run a padding past it, and so did the wrapper, which made
        // the page wider than the phone: Android Chrome zoomed out to fit,
        // leaving a white strip down the right and the top bar adrift (Kai,
        // 2026-12-14). Pieces thrown past the edge are off screen anyway.
        const left = host.getBoundingClientRect().left;
        padL = snap(Math.max(pad, left));
        cssW = vw - left + padL;
        wrap.style.width = `${Math.round(Math.min(wordW, vw - left + pad))}px`;
        wrap.style.left = `${-pad}px`;
        wrap.style.top = `${-pad}px`;
        host.style.height = `${Math.round(CAP * cell + ins * 2)}px`;
        shiftX = pad - padL;
        // The word moves into the pane; the canvas itself stays put.
        padL += ins;
        glass?.place(0, 0, Math.round(cols * cell + ins * 2), Math.round(CAP * cell + ins * 2));
      } else {
        if (vw < PHONE) {
          /*
            On a phone KELLERT breaks out of the column and spans the screen
            less a slim edge (Kai, 2026-12-14: "Kellert needs to stretch
            further across"), about 93% of it. The canvas is the full screen
            wide and starts at its left edge, so it never makes the page
            wider.
          */
          const edge = Math.round(Math.max(12, vw * 0.035));
          cell = fit(vw - edge * 2);
          cssW = vw;
          shiftX = -r.left;
        } else {
          /*
            From a tablet up it spans SPAN of its column, centred, and the
            canvas reaches a little into the page's own margins either side,
            never past the screen, so pieces pushed out of the K or the T
            have somewhere to go.
          */
          cell = fit(r.width * SPAN);
          const out = Math.max(0, Math.min(r.left, vw - r.right, 80));
          cssW = r.width + out * 2;
          shiftX = -out;
        }
        // Centred in the canvas, which is centred on the column.
        padL = snap((cssW - cols * cell) / 2);
        pad = snap(Math.max(PAD_MIN, cell * PAD_CELLS));
        wrap.style.height = `${Math.round(CAP * cell + pad * 2)}px`;
      }
      padT = pad + ins;
      cssW = snap(cssW);
      cssH = snap(CAP * cell + padT + pad + ins);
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
      const fade = radiusOf(cell);
      for (let n = 0; n < count; n++) {
        if (Math.abs(ox[n]) + Math.abs(oy[n]) > 0.3) {
          loose.push(n);
          continue;
        }
        tracePiece(ctx, kind[n], padL + gx[n] * cell, padT + gy[n] * cell, cell);
      }
      ctx.fill();
      for (const n of loose) {
        const x = padL + gx[n] * cell + ox[n] + cell / 2;
        const y = padT + gy[n] * cell + oy[n] + cell / 2;
        const thrown = Math.abs(ox[n]) + Math.abs(oy[n]);
        ctx.globalAlpha = 1 - Math.min(1, thrown / fade) * 0.45;
        const turn = ((ox[n] - oy[n]) / cell) * 0.12 * jitter[n];
        ctx.beginPath();
        tracePieceTurned(ctx, kind[n], x, y, cell, turn);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = () => {
      raf = 0;
      const r = radiusOf(cell);
      const r2 = r * r;
      const push = r * PUSH;
      let motion = 0;
      let offset = 0;

      let px = 0;
      let py = 0;
      if (cx !== null && cy !== null) {
        const b = canvas.getBoundingClientRect();
        px = cx - b.left;
        py = cy - b.top;
      }

      for (let n = 0; n < count; n++) {
        const homeX = padL + gx[n] * cell;
        const homeY = padT + gy[n] * cell;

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
      glass?.destroy();
      if (title) host.style.height = "";
    };
  }, [title]);

  return (
    <div ref={wrapRef} className={title ? "dot-title-canvas" : "wordmark-canvas"} aria-hidden="true">
      <canvas ref={canvasRef} className="pointer-events-none absolute block" />
    </div>
  );
}
