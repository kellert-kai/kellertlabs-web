"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/** A little longer than the build in globals.css (THE BAR'S LOGO BUILD). */
const BUILD_MS = 1700;
let timer: ReturnType<typeof setTimeout> | undefined;

function play(el: HTMLElement, restart: boolean) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (restart) {
    el.removeAttribute("data-play");
    void el.offsetWidth; // a new run, even mid-build
    el.setAttribute("data-play", "");
  }
  clearTimeout(timer);
  timer = setTimeout(() => el.removeAttribute("data-play"), BUILD_MS);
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
 */
export function LogoTap({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const loaded = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    if (ref.current) play(ref.current, loaded.current);
    loaded.current = true;
  }, [pathname]);

  return (
    <Link
      ref={ref}
      href="/"
      prefetch={false}
      aria-label={label}
      className={className}
      data-play=""
      onClick={(e) => play(e.currentTarget, true)}
    >
      {children}
    </Link>
  );
}
