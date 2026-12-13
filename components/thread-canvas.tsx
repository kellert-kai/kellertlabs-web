"use client";

import { useEffect, useRef } from "react";

import { threadDepth, threadX, threadZone } from "@/lib/thread";

/**
 * The thread (Kai, 2026-12-13: "sliding down the page, you need to have this
 * spiral constantly moving through it ... tell a story").
 *
 * THE STORY, in the order a reader meets it. The page opens on three words.
 * Two are struck out and break into loose dots: that is effort with no
 * direction. The third, OBSESSION, takes the whole screen. Out of that white
 * the loose dots draw together into ONE line, and from there to the bottom of
 * the page it never breaks: it spirals down, the cells of PRODUCTS ride it
 * into their title and it passes behind the things that were built; the
 * cells of THE LIBRARY ride it in and it passes behind what was read; and it
 * tightens to a point and runs into KELLERT, the name. Scatter, focus, work,
 * name: one line.
 *
 * HOW. A viewport-sized canvas, sticky inside `.thread-layer`, which sits
 * BEHIND the sections of `.thread-zone` (app/page.tsx), so tiles, books and
 * buttons cover the thread and only open page shows it. The curve is
 * lib/thread.ts. The reader's scroll moves the head, which runs a little
 * ahead of the middle of the screen with about a screen of line behind it;
 * the spiral also turns slowly on its own, so it is never still. That idle
 * turn is time-driven, a recorded exception to "motion is caused", at Kai's
 * request. It runs only while the zone is on screen, and not at all under
 * reduced motion, where there is no thread.
 */
export function ThreadCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const found = threadZone(canvas);
    if (!found) return;
    const { zone } = found;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    /** Pixels of page between one dot and the next. */
    const STEP = 3.4;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let end = 0;
    let visible = false;
    let raf = 0;

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      end = threadZone(canvas)?.end ?? 0;
    };

    const smooth = (v: number) => {
      const c = Math.min(1, Math.max(0, v));
      return c * c * (3 - 2 * c);
    };

    const frame = () => {
      raf = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (still.matches || !visible || !end) return;
      const t = performance.now() / 1000;
      // The canvas's own top, in the zone's coordinates.
      const top = canvas.getBoundingClientRect().top - zone.getBoundingClientRect().top;
      const head = Math.min(end, top + h * 0.8);
      const tail = Math.max(0, head - h * 1.1);
      const dot = w < 640 ? 2 : 2.6;
      ctx.fillStyle = "#0a0a0a";
      // Counted from the top of the page, so a dot keeps its place on the
      // line as the reader scrolls instead of swimming.
      for (let i = Math.ceil(tail / STEP); i * STEP <= head; i++) {
        const y = i * STEP;
        let x = threadX(y, end, w, h, t);
        const depth = threadDepth;
        // The first half screen is the gathering: each dot starts loose,
        // wandering wide of the line, and is drawn onto it.
        const loose = 1 - smooth(y / (h * 0.55));
        let dy = 0;
        if (loose > 0) {
          const a = i * 2.399;
          const far = loose * Math.min(w * 0.45, 360) * (0.35 + ((i * 7919) % 97) / 150);
          x += Math.cos(a + t * 0.4) * far;
          dy = Math.sin(a * 1.3 + t * 0.35) * far * 0.45;
        }
        // Faint at the tail, full at the head; the back of each turn recedes.
        const along = smooth((y - tail) / (h * 0.6));
        ctx.globalAlpha = along * (0.3 + 0.34 * (depth + 1) * 0.5) * (1 - loose * 0.4);
        const size = dot * (0.8 + 0.3 * depth);
        ctx.fillRect(x - size / 2, y - top + dy - size / 2, size, size);
      }
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      wake();
    });
    ro.observe(zone);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    io.observe(zone);
    still.addEventListener("change", wake);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      still.removeEventListener("change", wake);
    };
  }, []);

  return <canvas ref={ref} />;
}
