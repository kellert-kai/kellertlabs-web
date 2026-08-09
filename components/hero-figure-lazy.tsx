"use client";

import dynamic from "next/dynamic";

import { RestPoseSvg } from "@/components/rest-pose-svg";

/**
 * Code-splits the animated figure out of the initial bundle.
 *
 * `ssr: false` only works inside a Client Component, which is why this wrapper
 * exists at all (see node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md).
 *
 * The placeholder reserves the exact same box as the canvas and paints the rest
 * pose into it, so the hero headline paints immediately, the swap causes zero
 * layout shift, and there is never a visible empty rectangle.
 */
const HeroFigure = dynamic(
  () => import("@/components/hero-figure").then((m) => m.HeroFigure),
  {
    ssr: false,
    loading: () => <RestPoseSvg className="absolute inset-0 h-full w-full" />,
  },
);

export function HeroFigureLazy() {
  return <HeroFigure />;
}
