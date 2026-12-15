"use client";

import { useEffect, useRef } from "react";

/**
 * THE SHAPE FIELD, TIGHT (Kai, 2026-12-14: "a wall paper for the black screen
 * and white screen of triangles, squares and rectangles, the exact shapes as
 * the logo, in a repeating pattern, and sometimes they move in waves". From
 * three drafts he picked Shape field, then asked for it closer together and
 * for "waves moving through it when scrolling to a new section to rotate the
 * shapes 90 degrees", and picked the Tight field draft).
 *
 * A grid behind the home page, about 24 shapes across, one per cell, taken
 * from the KL mark at its own proportions: the 1:5 bar, the mark's three right
 * triangles in their three orientations, and the 20 x 20 full stop at half
 * ink. The mark itself is never redrawn here; these are its parts, at Kai's
 * call, as a recorded exception to DESIGN.md's no-texture rule.
 *
 * At rest the field is faint and still. Each time the reader scrolls into a
 * new section (the hero, Products, the Library, the wordmark), a wave sweeps
 * across the screen in the direction of the scroll and turns every shape a
 * quarter turn. The shapes stay turned until the next section. The ink
 * follows the scroll fade through --bg, so the field is light on the black
 * screen and dark on the white one.
 *
 * Cost: one fixed canvas, painted only while a wave runs or the palette
 * moves. Under reduced motion it is painted once and never turns.
 */

/* The mark's shapes in its own units (public/logo/kl-mark-*.svg). */
type Tri = readonly (readonly [number, number])[];
const TRI: Record<"a" | "b" | "c", Tri> = {
  a: [[0, 0], [45, 0], [0, 45]],
  b: [[0, 0], [0, 45], [45, 45]],
  c: [[0, 45], [45, 45], [45, 0]],
};
const SEQ = ["bar", "a", "b", "bar", "c", "sq"] as const;

/** A wave's length in ms. */
const WAVE = 1400;

/** Ink at rest, on black and on white, and the lift a passing wave adds. */
const REST_DARK = 0.11;
const REST_LIGHT = 0.08;
const LIFT = 0.14;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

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
    let turns = 0;
    let start = -1e9;
    let down = true;
    let raf = 0;
    let lastBg = -1;
    let lastY = window.scrollY;
    let section: Element | null = null;

    const readBg = () =>
      clamp01(Number.parseFloat(getComputedStyle(root).getPropertyValue("--bg")) || 0);

    // Sized from the canvas's own box, which CSS fixes at the LARGE viewport
    // (100lvh), pinned to the screen's top, or its bottom in Chrome on
    // Android (globals.css, THE SHAPE FIELD). On a phone the address bar hides as you scroll down; that
    // changes innerHeight and fires resize, and re-sizing the bitmap then
    // stretched and re-drew the pattern, a visible jump (Kai, Android Chrome,
    // 2026-12-15). The box does not change when the bar moves, so a resize
    // that leaves it the same size now does nothing. Returns true if it changed.
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = canvas.clientWidth || window.innerWidth;
      const nh = canvas.clientHeight || window.innerHeight;
      const bw = Math.round(nw * dpr);
      const bh = Math.round(nh * dpr);
      if (nw === w && nh === h && canvas.width === bw && canvas.height === bh) return false;
      w = nw;
      h = nh;
      canvas.width = bw;
      canvas.height = bh;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };

    const paint = (now: number) => {
      const bg = readBg();
      lastBg = bg;
      const mix = (a: number, b: number) => Math.round(a + (b - a) * bg);
      const ink = `${mix(242, 8)}, ${mix(244, 9)}, ${mix(245, 10)}`;
      const rest = REST_DARK + (REST_LIGHT - REST_DARK) * bg;

      // Tight (Kai): about 24 cells across a phone, 13 to 22px each.
      const cell = Math.max(13, Math.min(22, w / 24));
      const s = (cell * 0.74) / 45;
      const cols = Math.ceil(w / cell) + 1;
      const rows = Math.ceil(h / cell) + 1;
      const e = (now - start) / WAVE;
      const run = e >= 0 && e < 1;

      ctx.clearRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) {
        const cy = r * cell + cell / 2;
        // Where this row sits along the wave: top first when scrolling down.
        const along = down ? cy / h : 1 - cy / h;
        const t = run ? clamp01(e * 1.6 - along * 0.6) : 1;
        const q = turns - 1 + ease(t);
        const lift = run ? Math.sin(t * Math.PI) : 0;
        ctx.fillStyle = `rgba(${ink}, ${rest + lift * LIFT})`;
        for (let k = 0; k < cols; k++) {
          const kind = SEQ[(k + r * 2) % SEQ.length];
          ctx.save();
          ctx.translate(k * cell + cell / 2, cy);
          ctx.rotate((q * Math.PI) / 2);
          if (kind === "bar") {
            ctx.fillRect(-4.5 * s, -22.5 * s, 9 * s, 45 * s);
          } else if (kind === "sq") {
            ctx.globalAlpha = 0.5;
            ctx.fillRect(-10 * s, -10 * s, 20 * s, 20 * s);
          } else {
            const pts = TRI[kind];
            ctx.beginPath();
            pts.forEach(([px, py], i) =>
              i ? ctx.lineTo(-22.5 * s + px * s, -22.5 * s + py * s) : ctx.moveTo(-22.5 * s + px * s, -22.5 * s + py * s),
            );
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }
      return run;
    };

    const frame = (now: number) => {
      raf = 0;
      if (paint(now)) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    // A new section under the middle of the screen sets a wave going.
    const sections = [
      document.getElementById("main"),
      ...Array.from(document.querySelectorAll(".thread-zone > *, .page-top > section")),
    ].filter((el): el is Element => !!el);
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || entry.target === section) continue;
          const first = section === null;
          section = entry.target;
          if (first || still.matches) continue;
          turns += 1;
          start = performance.now();
          kick();
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    sections.forEach((el) => seen.observe(el));

    // The palette moves only with the scroll; repaint when it does.
    const onScroll = () => {
      const y = window.scrollY;
      down = y >= lastY;
      lastY = y;
      if (Math.abs(readBg() - lastBg) > 0.002) kick();
    };
    const onResize = () => {
      if (size()) kick();
    };

    turns = 1;
    size();
    kick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    still.addEventListener("change", kick);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      still.removeEventListener("change", kick);
    };
  }, []);

  return <canvas ref={ref} className="shape-field" aria-hidden />;
}
