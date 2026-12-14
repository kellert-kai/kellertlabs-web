"use client";

import { useEffect, useRef } from "react";

import { RUNG, helixAngle, helixAxis, helixReach } from "@/lib/flock";
import { TIMELINE, slice } from "@/lib/timeline";

/**
 * The flock: ONE set of dots for the whole home page, hero to KELLERT (Kai,
 * 2026-12-13: "a continuous flow"). The same dots are on screen from the
 * moment the first word breaks until the last of them runs into KELLERT,
 * just above the footer. Nothing is handed from one set of dots to another, and
 * there is never a screen without them.
 *
 * THE STORY, in the order a reader meets it. Three words. Two are struck out
 * and break up, and where their cells go the flock appears: a loose cloud,
 * effort with no direction, which a pointer or a finger can stir. OBSESSION
 * takes the whole screen, and as it does the cloud draws into a double
 * helix down the right edge of the screen (Kai, 2026-12-14: "Design helix
 * but as spinning and built the page around it so the spiral is always on
 * screen"). From there it never leaves the screen: it spins, scrolling turns
 * it like a screw, the cells of PRODUCTS and THE LIBRARY leave it to form
 * their titles, and as KELLERT, the name, comes up the screen the two
 * strands close into one line and run into it. It never enters the footer
 * (Kai, 2026-12-14). Scatter, focus, work, name: one line.
 *
 * HOW (the pattern the scroll-driven particle sites share: one canvas pinned
 * to the screen, one set of particles, each particle's place a blend between
 * targets chosen by scroll progress, plus a slow idle motion).
 * - One fixed canvas the size of the screen, behind `.thread-zone` and in
 *   front of the hero, drawn white with `mix-blend-mode: difference`, so the
 *   dots are chalk on graphite, ink on white, and light again on the black
 *   footer with no colour logic, including halfway through the zoom.
 * - Every dot has two places: its spot in the cloud, and its spot on one of
 *   the helix's two strands. Scroll progress through the hero
 *   (lib/timeline.ts) blends one into the other, each dot on its own beat.
 * - The helix is lib/flock.ts, pinned to the SCREEN in its own lane
 *   (--helix-lane in app/globals.css), which the sections leave empty, so it
 *   never crosses a tile, a book or a line of text. The dots travel slowly
 *   along the strands, and faint rungs join them every RUNG pixels of page,
 *   so the ladder scrolls with the content while the helix stays put.
 * - ROUND dots at the screen's real pixel density (up to 3x), spaced so each
 *   reads as a dot: Kai's phone showed the first version as a jagged,
 *   pixel-stepped stroke, because 2px squares were packed 2px apart on a
 *   canvas capped at 2x.
 * - It keeps clear of words: dots fade out where they would cross the top
 *   bar, a title, or the shelf's hint (QUIET below), and return after. They
 *   fade out above the footer and are never drawn inside it.
 * - Idle motion is time-driven, a recorded exception to "motion is caused",
 *   at Kai's request. Nothing at all under reduced motion.
 */
export function FlockCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const track = document.querySelector<HTMLElement>(".fade-track");
    if (!canvas || !ctx || !track) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    let w = 0;
    let h = 0;
    let dpr = 1;
    let n = 0;
    let a = new Float32Array(0);
    let b = new Float32Array(0);
    let c = new Float32Array(0);
    let raf = 0;
    /** The pointer or finger, in screen coordinates. */
    let px: number | null = null;
    let py = 0;

    /** Things the line must not draw across, re-measured every frame. */
    const QUIET = ".liquid-glass, .thread-zone .dot-title, .shelf-hint, .wordmark";
    let quiet: Element[] = [];
    /** Each one's box on screen this frame: left, top, right, bottom. */
    let boxes = new Float32Array(0);

    const resize = () => {
      dpr = Math.min(3, window.devicePixelRatio || 1);
      quiet = [...document.querySelectorAll(QUIET)];
      boxes = new Float32Array(quiet.length * 4);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      // Two strands, each with a dot about every 4px, so each dot is a dot.
      const want = Math.round((2 * h * 1.16) / (w < 640 ? 4.4 : 3.8));
      if (want !== n) {
        n = want;
        a = new Float32Array(n);
        b = new Float32Array(n);
        c = new Float32Array(n);
        // A hash, not Math.random(), so a dot is the same dot on every visit.
        for (let i = 0; i < n; i++) {
          let v = ((i + 1) * 2654435761) >>> 0;
          v ^= v >>> 15;
          v = (v * 2246822519) >>> 0;
          a[i] = ((v >>> 8) & 4095) / 4095;
          v ^= v >>> 13;
          v = (v * 3266489917) >>> 0;
          b[i] = ((v >>> 8) & 4095) / 4095;
          c[i] = ((v >>> 20) & 4095) / 4095;
        }
      }
    };

    const smooth = (v: number) => {
      const k = Math.min(1, Math.max(0, v));
      return k * k * (3 - 2 * k);
    };

    const frame = () => {
      raf = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (still.matches) return;
      const span = track.offsetHeight - window.innerHeight;
      const y0 = window.scrollY;
      const p = span > 0 ? Math.min(1, Math.max(0, (y0 - track.offsetTop) / span)) : 1;
      // The flock arrives as the two words go, and gathers as the third grows.
      const born = slice(p, [TIMELINE.word1[0], TIMELINE.word2[1]]);
      if (born <= 0) return;
      const gather = slice(p, [TIMELINE.zoom[0], TIMELINE.zoom[1] + 0.05]);
      const t = performance.now() / 1000;

      // Where the helix ends: in KELLERT, the name. endY is on screen. It ran
      // on into the footer's KL mark until 2026-12-14, when Kai saw it
      // crossing the footer on his phone; the footer is now never drawn on.
      const name = document.querySelector(".thread-zone .wordmark")?.getBoundingClientRect();
      const endX = name ? name.left + name.width / 2 : w / 2;
      const endY = name ? name.top + name.height / 2 : Infinity;
      /** The footer's top edge on screen: nothing is drawn below it. */
      const floor = document.querySelector(".site-footer")?.getBoundingClientRect().top ?? Infinity;

      // Only the boxes on screen matter; the rest are skipped.
      let live = 0;
      for (const el of quiet) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -40 || r.top > h + 40 || r.width === 0) continue;
        boxes[live++] = r.left;
        boxes[live++] = r.top;
        boxes[live++] = r.right;
        boxes[live++] = r.bottom;
      }
      /** How close a dot may come to words before it starts to fade. */
      const margin = w < 640 ? 10 : 16;
      const soft = 22;
      /** Full ink `soft` pixels from a box, none inside it, none in the footer. */
      const clearAt = (x: number, y: number) => {
        let clear = 1;
        for (let k = 0; k < live; k += 4) {
          const ox = Math.max(boxes[k] - margin - x, 0, x - boxes[k + 2] - margin);
          const oy = Math.max(boxes[k + 1] - margin - y, 0, y - boxes[k + 3] - margin);
          const out = Math.max(ox, oy) / soft;
          if (out < clear) clear = out;
        }
        return clear * smooth((floor - 12 - y) / 36);
      };

      const axis = helixAxis(w);
      const reach = helixReach(w);
      /** The screen height over which the strands close up and leave the lane for KELLERT. */
      const merge = Math.min(h * 0.42, 340);
      /** How open the helix is at screen height `y`: 1 in its lane, 0 at KELLERT. */
      const opened = (y: number) => smooth((endY - y) / merge);
      const dot = w < 640 ? 2.2 : 2.8;
      const stir = w < 640 ? 70 : 110;
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < n; i++) {
        const alive = smooth(born * 1.35 - c[i] * 0.35);
        if (alive <= 0) continue;
        // In the cloud: its own spot round the words, wandering.
        const cx = w / 2 + (a[i] - 0.5) * w * 0.88 + Math.sin(t * 0.5 + i) * 14;
        const cy = h / 2 + (b[i] - 0.5) * h * 0.52 + Math.cos(t * 0.43 + i * 1.3) * 14;
        // On the helix: its strand, and its place down the screen, drifting
        // slowly along it.
        const strand = i & 1;
        const s = (i / n + t * 0.018) % 1;
        let ly = (s * 1.16 - 0.08) * h;
        let shown = smooth(s / 0.08) * smooth((1 - s) / 0.08);
        if (ly > endY) {
          ly = endY;
          shown = 0;
        }
        const near = opened(ly);
        const angle = helixAngle(ly, y0, t) + strand * Math.PI;
        const depth = Math.sin(angle);
        const lx = endX + (axis - endX) * near + Math.cos(angle) * reach * near;

        const g = smooth(gather * 1.4 - b[i] * 0.4);
        let x = cx + (lx - cx) * g;
        let y = cy + (ly - cy) * g;
        // A pointer or finger pushes the dots near it aside.
        if (px !== null) {
          const dx = x - px;
          const dy = y - py;
          const d = Math.hypot(dx, dy) || 1;
          if (d < stir) {
            const f = (1 - d / stir) ** 2 * stir * 0.7;
            x += (dx / d) * f;
            y += (dy / d) * f;
          }
        }
        const alpha = alive * clearAt(x, y) * (1 - g * (1 - shown)) * (0.5 + 0.2 * (1 - g) + 0.42 * g * (depth + 1) * 0.5);
        if (alpha < 0.01) continue;
        ctx.globalAlpha = alpha;
        const size = dot * (1 + 0.3 * depth * g);
        ctx.beginPath();
        ctx.arc(x, y, size / 2, 0, 6.2832);
        ctx.fill();
      }

      // The rungs: faint dots across from strand to strand, every RUNG pixels
      // of page, once the cloud has gathered. Seen edge on, a rung is short.
      const ladder = smooth(gather * 1.6 - 0.6);
      if (ladder > 0) {
        const gapDots = w < 640 ? 8 : 9;
        for (let k = Math.ceil((y0 - 20) / RUNG); k * RUNG - y0 < Math.min(h + 20, endY); k++) {
          const y = k * RUNG - y0;
          const near = opened(y);
          const angle = helixAngle(y, y0, t);
          const centre = endX + (axis - endX) * near;
          const half = Math.cos(angle) * reach * near;
          const m = Math.round(Math.abs(half * 2) / gapDots);
          for (let j = 1; j < m; j++) {
            const x = centre - half + (half * 2 * j) / m;
            const alpha = 0.3 * ladder * clearAt(x, y);
            if (alpha < 0.01) continue;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(x, y, dot * 0.38, 0, 6.2832);
            ctx.fill();
          }
        }
      }
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      px = e.clientX;
      py = e.clientY;
    };
    const onTouch = (e: TouchEvent) => {
      const f = e.touches[0];
      if (f) {
        px = f.clientX;
        py = f.clientY;
      } else {
        px = null;
      }
    };
    const onLeave = () => {
      px = null;
    };
    const onResize = () => {
      resize();
      wake();
    };

    resize();
    wake();
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("touchend", onTouch, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    still.addEventListener("change", wake);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onTouch);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      still.removeEventListener("change", wake);
    };
  }, []);

  return <canvas ref={ref} className="flock" aria-hidden="true" />;
}
