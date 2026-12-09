"use client";

import { useEffect } from "react";

/**
 * Wakes the product drawings. With a mouse they move while a plate is pointed
 * at or focused (CSS alone); on a touch screen, which has no hover, a plate
 * plays while at least half of it is on screen. Nothing runs off screen, and
 * nothing under reduced motion (the CSS holds the drawings still).
 */
export function ProductsLive() {
  useEffect(() => {
    if (window.matchMedia("(hover: hover)").matches) return;
    const plates = document.querySelectorAll<HTMLElement>(".product");
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          (e.target as HTMLElement).dataset.live = e.isIntersecting ? "true" : "false";
        }
      },
      { threshold: 0.5 },
    );
    plates.forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, []);
  return null;
}
