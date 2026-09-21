"use client";

import { useEffect } from "react";

const SPEED = 18; // CSS px per second: slow enough to read the spines
const RESUME_AFTER = 4000; // ms after the reader last touched the shelf

/**
 * When the shelf is wider than the screen, drift it slowly left to right and
 * back, like browsing along a shelf. The track is a native horizontal
 * scroller, so a swipe, a trackpad or the keyboard move it directly; any of
 * those, a pointer resting on it, or an open book pauses the drift, which
 * picks up again from wherever the reader left it. It never runs when the
 * books fit, when the shelf is off screen or the tab is hidden, or under
 * reduced motion.
 */
export function ShelfDrift() {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".shelf-scroller");
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");

    let raf = 0;
    let last = 0;
    let pos = el.scrollLeft;
    let dir = 1;
    let visible = false;
    let hovering = false;
    let pausedUntil = 0;

    const touched = () => {
      pausedUntil = performance.now() + RESUME_AFTER;
    };
    const shouldRun = () =>
      visible &&
      !still.matches &&
      !document.hidden &&
      el.scrollWidth - el.clientWidth > 2;

    const tick = (now: number) => {
      raf = 0;
      if (!shouldRun()) return;
      const dt = last ? Math.min(now - last, 64) / 1000 : 0;
      last = now;
      const max = el.scrollWidth - el.clientWidth;
      const idle =
        !hovering &&
        now > pausedUntil &&
        !document.querySelector(".book-open:popover-open, .shelf-item[data-open]");
      if (!idle) {
        // Pick up from wherever the reader left it.
        pos = el.scrollLeft;
      } else {
        pos += dir * SPEED * dt;
        if (pos >= max) {
          pos = max;
          dir = -1;
        } else if (pos <= 0) {
          pos = 0;
          dir = 1;
        }
        el.scrollLeft = pos;
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!raf && shouldRun()) {
        last = 0;
        pos = el.scrollLeft;
        raf = requestAnimationFrame(tick);
      }
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    });
    io.observe(el);
    const ro = new ResizeObserver(start);
    ro.observe(el);

    // A mouse resting on the shelf holds it still so a book can be read. On
    // touch a tap fires pointerenter with no reliable pointerleave, so only
    // a real mouse counts as hovering.
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovering = true;
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hovering = false;
      touched();
    };
    const onVisibility = () => start();
    el.addEventListener("pointerdown", touched);
    el.addEventListener("touchstart", touched, { passive: true });
    el.addEventListener("wheel", touched, { passive: true });
    el.addEventListener("keydown", touched);
    el.addEventListener("focusin", touched);
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", onVisibility);
    still.addEventListener("change", onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      el.removeEventListener("pointerdown", touched);
      el.removeEventListener("touchstart", touched);
      el.removeEventListener("wheel", touched);
      el.removeEventListener("keydown", touched);
      el.removeEventListener("focusin", touched);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", onVisibility);
      still.removeEventListener("change", onVisibility);
    };
  }, []);
  return null;
}
