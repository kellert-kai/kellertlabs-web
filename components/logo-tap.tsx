"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

/** A little longer than the build in globals.css (THE BAR'S LOGO BUILD). */
const BUILD_MS = 1700;
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * The bar's home link. A tap plays the KL logo build on the mark, once, the
 * way darce.app's bar logo answers a tap (Kai, 2026-12-13). It only flips
 * `data-play` on the link; the pieces are server-rendered in site-nav.tsx and
 * the motion is CSS. The bar outlives a page change, so the build carries on
 * across the trip home. Reduced motion: no build.
 */
export function LogoTap({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const tap = (e: MouseEvent<HTMLAnchorElement>) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = e.currentTarget;
    el.removeAttribute("data-play");
    void el.offsetWidth; // restart on a second tap
    el.setAttribute("data-play", "");
    clearTimeout(timer);
    timer = setTimeout(() => el.removeAttribute("data-play"), BUILD_MS);
  };
  return (
    <Link href="/" prefetch={false} aria-label={label} className={className} onClick={tap}>
      {children}
    </Link>
  );
}
