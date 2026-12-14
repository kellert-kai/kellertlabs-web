"use client";

import { useEffect, useRef } from "react";

/**
 * THE SHAPE FIELD (Kai, 2026-12-14: "a wall paper for the black screen and
 * white screen of triangles, squares and rectangles, the exact shapes as the
 * logo, in a repeating pattern, and sometimes they move in waves". He picked
 * this direction from three drafts, "Shape field but closer together").
 *
 * A grid behind the home page, one shape per cell, taken from the KL mark at
 * its own proportions: the 1:5 bar, the mark's three right triangles in their
 * three orientations, and the 20 x 20 full stop at half ink. The mark itself
 * is never redrawn here; these are its parts, at Kai's call, as a recorded
 * exception to DESIGN.md's no-texture rule.
 *
 * At rest the field is faint and still. Every few seconds a ripple spreads
 * from one corner of the screen: as it passes, each triangle turns a quarter
 * and back, bars squash and recover, squares swell, and the ink lifts. Then
 * it rests again. The ink follows the scroll fade through --bg, so the same
 * field is light on the black screen and dark on the white one.
 *
 * Cost: one fixed canvas, painted only while a ripple runs or the palette
 * moves. Under reduced motion it is painted once and never moves.
 */

/* The mark's shapes in its own units (public/logo/kl-mark-*.svg). */
type Tri = readonly (readonly [number, number])[];
const TRI: Record<"a" | "b" | "c", Tri> = {
  a: [[0, 0], [45, 0], [0, 45]],
  b: [[0, 0], [0, 45], [45, 45]],
  c: [[0, 45], [45, 45], [45, 0]],
};
const SEQ = ["bar", "a", "b", "bar", "c", "sq"] as const;

/** A ripple's length, and the rest between ripples, in ms. */
const RIPPLE = 3200;
const EVERY = 9000;
const FIRST = 1600;

/** Ink at rest, on black and on white, and the lift a ripple adds. */
const REST_DARK = 0.1;
const REST_LIGHT = 0.075;
const LIFT = 0.16;

const hump = (x: number) => (x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI));

export function ShapeField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const root = document.documentElement;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    let w = 0;
    let h = 0;
    let start = -1e9;
    let origin = 0;
    let raf = 0;
    let timer = 0;
    let lastBg = -1;

    const readBg = () =>
      Math.min(1, Math.max(0, Number.parseFloat(getComputedStyle(root).getPropertyValue("--bg")) || 0));

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const poly = (pts: Tri, x: number, y: number, s: number) => {
      ctx.beginPath();
      pts.forEach(([px, py], k) => (k ? ctx.lineTo(x + px * s, y + py * s) : ctx.moveTo(x + px * s, y + py * s)));
      ctx.closePath();
      ctx.fill();
    };

    const paint = (now: number) => {
      const bg = readBg();
      lastBg = bg;
      const mix = (a: number, b: number) => Math.round(a + (b - a) * bg);
      const ink = `${mix(242, 8)}, ${mix(244, 9)}, ${mix(245, 10)}`;
      const rest = REST_DARK + (REST_LIGHT - REST_DARK) * bg;

      // Closer together than the draft (Kai): about 15 cells across a phone,
      // never bigger than 32px or smaller than 20px.
      const cell = Math.max(20, Math.min(32, w / 15));
      const s = (cell * 0.66) / 45;
      const cols = Math.ceil(w / cell) + 1;
      const rows = Math.ceil(h / cell) + 1;
      const e = now - start;
      const p = e >= 0 && e < RIPPLE ? e / RIPPLE : -1;
      const ox = origin % 2 ? w : 0;
      const oy = origin > 1 ? h : 0;
      const diag = Math.hypot(w, h);

      ctx.clearRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < cols; k++) {
          const kind = SEQ[(k + r * 2) % SEQ.length];
          const cx = k * cell + cell / 2;
          const cy = r * cell + cell / 2;
          const f = p < 0 ? 0 : hump((p * 1.5 - Math.hypot(cx - ox, cy - oy) / diag) / 0.25 + 0.5);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.fillStyle = `rgba(${ink}, ${rest + f * LIFT})`;
          if (kind === "bar") {
            ctx.scale(1, 1 - f * 0.35);
            ctx.fillRect(-4.5 * s, -22.5 * s, 9 * s, 45 * s);
          } else if (kind === "sq") {
            const z = 1 + f * 0.4;
            ctx.globalAlpha = 0.5;
            ctx.fillRect(-10 * s * z, -10 * s * z, 20 * s * z, 20 * s * z);
          } else {
            ctx.rotate((f * Math.PI) / 2);
            poly(TRI[kind], -22.5 * s, -22.5 * s, s);
          }
          ctx.restore();
        }
      }
      return p >= 0;
    };

    const frame = (now: number) => {
      raf = 0;
      if (paint(now)) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const ripple = () => {
      timer = 0;
      if (still.matches) return;
      if (!document.hidden) {
        start = performance.now();
        origin = (origin + 1) % 4;
        kick();
      }
      timer = window.setTimeout(ripple, EVERY);
    };
    const restart = () => {
      window.clearTimeout(timer);
      start = -1e9;
      kick();
      if (!still.matches) timer = window.setTimeout(ripple, FIRST);
    };

    // The palette moves only with the scroll; repaint when it does.
    const onScroll = () => {
      if (Math.abs(readBg() - lastBg) > 0.002) kick();
    };
    const onResize = () => {
      size();
      kick();
    };

    size();
    restart();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    still.addEventListener("change", restart);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      still.removeEventListener("change", restart);
    };
  }, []);

  return <canvas ref={ref} className="shape-field" aria-hidden />;
}
