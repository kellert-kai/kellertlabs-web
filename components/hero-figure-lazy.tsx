"use client";

import { Suspense, lazy, type ReactNode } from "react";

import { FIGURE_BOX } from "@/lib/hero-layout";

/**
 * Code-splits the animated figure out of the initial bundle.
 *
 * `placeholder` is the rest pose, rendered to SVG on the server and passed down
 * as children. Rendering it from inside this client component instead pulled
 * the rig, the keyframes and the SVG figure into the initial bundle, which is
 * the opposite of what a lazy boundary is for.
 *
 * It reserves the exact same box as the canvas, so the hero headline paints
 * immediately, the swap causes zero layout shift, and there is never a visible
 * empty rectangle. The sibling's sparring-scene-lazy.tsx uses a bare
 * `<div aria-hidden />` here, which leaves a hole on a slow connection.
 */
const HeroFigure = lazy(() =>
  import("@/components/hero-figure").then((m) => ({ default: m.HeroFigure })),
);

export function HeroFigureLazy({ placeholder }: { placeholder: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className={FIGURE_BOX} aria-hidden="true">
          {placeholder}
        </div>
      }
    >
      <HeroFigure />
    </Suspense>
  );
}
