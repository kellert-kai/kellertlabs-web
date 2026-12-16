"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/** A little longer than the build in globals.css (THE BAR'S LOGO BUILD). */
const BUILD_MS = 1700;
/** One timer per link, so the bar's and the footer's builds never cut each other short. */
const timers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

function play(el: HTMLElement, restart: boolean) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (restart) {
    el.removeAttribute("data-play");
    void el.offsetWidth; // a new run, even mid-build
    el.setAttribute("data-play", "");
  }
  clearTimeout(timers.get(el));
  timers.set(el, setTimeout(() => el.removeAttribute("data-play"), BUILD_MS));
}

/**
 * The bar's home link. The KL logo build plays on the mark once when a page
 * arrives and once on a tap, the way darce.app's bar logo does (Kai,
 * 2026-12-13). The link is server-rendered WITH `data-play`, so on a first
 * load the build runs from first paint with no flash of the finished mark;
 * this only clears the attribute afterwards, and sets it again on a tap or a
 * change of page. The pieces are in site-nav.tsx and the motion is CSS. The
 * bar outlives a page change, so a tap's build carries on across the trip
 * home. Reduced motion: no build (the CSS ignores `data-play` there).
 *
 * The footer's mark uses it too (Kai, 2026-12-16) with `onArrive={false}`:
 * it builds on a tap only.
 */
export function LogoTap({
  label,
  className,
  children,
  onArrive = true,
}: {
  label: string;
  className: string;
  children: ReactNode;
  /** The bar's mark builds when a page arrives. The footer's only on a tap. */
  onArrive?: boolean;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const loaded = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    if (onArrive && ref.current) play(ref.current, loaded.current);
    loaded.current = true;
  }, [pathname, onArrive]);

  return (
    <Link
      ref={ref}
      href="/"
      prefetch={false}
      aria-label={label}
      className={className}
      data-play={onArrive ? "" : undefined}
      onClick={(e) => {
        // The footer's mark on the home page: build here and stay put, since a
        // trip "home" from home would only jump to the top, away from it.
        if (!onArrive && pathname === "/" && !e.metaKey && !e.ctrlKey && !e.shiftKey) e.preventDefault();
        play(e.currentTarget, true);
      }}
    >
      {children}
    </Link>
  );
}
