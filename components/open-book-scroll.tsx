"use client";

import { useEffect } from "react";

import { BOOK_FOLD } from "@/lib/site";

const LINE = 16; // deltaMode 1 (line) unit, px
const SETTLED = 0.5; // px, below which a scroll is a rounding artefact

function wheelDelta(e: WheelEvent) {
  if (e.deltaMode === 1) return e.deltaY * LINE;
  if (e.deltaMode === 2) return e.deltaY * document.documentElement.clientHeight;
  return e.deltaY;
}

/**
 * Scrolls one page, and reports whether it had anywhere left to go. A
 * fractional scrollHeight leaves a sub-pixel tick at each end, which would
 * otherwise eat a whole wheel notch before the other page takes over.
 */
function push(page: HTMLElement, dy: number) {
  const was = page.scrollTop;
  page.scrollTop = was + dy;
  return Math.abs(page.scrollTop - was) > SETTLED;
}

/**
 * A wheel or trackpad gesture anywhere over an open book scrolls one of the
 * book's two pages, so the gesture always lands on the open spread and never
 * reaches the page behind the popover. It scrolls the page it is over, and
 * when that page is already at that end it scrolls the other one, so a long
 * summary on the left and short ideas on the right both move under one hand.
 * Scrolling is done by hand rather than left to the browser, since the spread
 * is a 3D scene and a page is not always where the pointer is. One delegated,
 * non-passive listener on document: every .spread is always in the DOM, so
 * the :popover-open in the selector below is what scopes this to the one open
 * book.
 */
export function OpenBookScroll() {
  useEffect(() => {
    if (!("popover" in HTMLElement.prototype)) return;
    const narrow = matchMedia(BOOK_FOLD);
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch-zoom and ctrl+wheel, leave to the browser
      const target = e.target as HTMLElement | null;
      const spread = target?.closest<HTMLElement>(
        ".book-open:popover-open .spread"
      );
      if (!spread) {
        // A book still flying back: the page is overflow hidden, but Lenis
        // scrolls it by script, so the wheel must not reach Lenis (on window).
        if (document.querySelector(".shelf-item[data-open]")) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      const dy = wheelDelta(e);
      if (dy === 0) return;
      e.preventDefault();
      const left = spread.querySelector<HTMLElement>(".page-left");
      const right = spread.querySelector<HTMLElement>(".page-right");
      if (!left || !right) return;
      // Over the cover or a turning page there is no page under the pointer,
      // so fall back to the half of the spread it is in.
      const over = target?.closest<HTMLElement>(".page");
      const r = spread.getBoundingClientRect();
      const onLeft = over
        ? over === left
        : narrow.matches
          ? e.clientY < r.top + r.height / 2
          : e.clientX < r.left + r.width / 2;
      const [first, other] = onLeft ? [left, right] : [right, left];
      if (!push(first, dy)) push(other, dy);
    };
    document.addEventListener("wheel", onWheel, { passive: false });
    return () => document.removeEventListener("wheel", onWheel);
  }, []);
  return null;
}
