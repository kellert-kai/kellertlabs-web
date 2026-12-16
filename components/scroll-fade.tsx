"use client";

import { useEffect } from "react";

import { PROGRESS_EVENT, TIMELINE, slice } from "@/lib/timeline";

/**
 * Drives the page's one animation from the scroll position.
 *
 * It writes two numbers onto <html>: `--p`, the reader's progress through
 * the track (0 at the top, 1 when the stage unpins), and `--bg`, the last
 * stretch of that progress, which the CSS uses to take the whole palette from
 * graphite to chalk. It also dispatches the progress as an event for the
 * words canvas. The ranges live in lib/timeline.ts. Everything downstream is
 * a pure function of `--p`, so scrolling back up reverses it exactly. Motion
 * is caused: nothing here moves unless the reader does.
 *
 * Reduced motion: the words stay, the page stays graphite, and this effect
 * never writes. The CSS carries the same rule so the two cannot disagree.
 */
export function ScrollFade() {
  useEffect(() => {
    const root = document.documentElement;
    const track = document.querySelector<HTMLElement>(".fade-track");
    if (!track) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;

    const write = () => {
      raf = 0;
      if (still.matches) {
        delete root.dataset.hero;
        root.style.removeProperty("--p");
        root.style.removeProperty("--bg");
        return;
      }
      // The pinned stage's own height (100svh), not innerHeight: innerHeight
      // grows when a phone's address bar hides mid-scroll, which shifted the
      // progress and nudged the words and the palette (Kai, 2026-12-15). With
      // the bar showing the two are equal, so nothing else changes.
      const stage = track.querySelector<HTMLElement>(".fade-stage");
      const span = track.offsetHeight - (stage?.offsetHeight || window.innerHeight);
      const p = span > 0 ? Math.min(1, Math.max(0, (window.scrollY - track.offsetTop) / span)) : 0;
      root.style.setProperty("--p", p.toFixed(4));
      root.style.setProperty("--bg", slice(p, TIMELINE.white).toFixed(4));
      // The words layer is fixed to the screen (globals.css, THE WORDS HOLD
      // STILL), so it is hidden once the stage would have scrolled away.
      if (p >= 1) root.dataset.hero = "past";
      else delete root.dataset.hero;
      // The words canvas listens for this rather than polling --p.
      window.dispatchEvent(new CustomEvent(PROGRESS_EVENT, { detail: p }));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(write);
    };

    write();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    still.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      still.removeEventListener("change", schedule);
      root.style.removeProperty("--p");
      root.style.removeProperty("--bg");
      delete root.dataset.hero;
    };
  }, []);
  return null;
}
