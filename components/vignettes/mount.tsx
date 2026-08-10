"use client";

import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";

import type { VignetteKind } from "./layout";

/**
 * The only piece of the vignette system that is allowed into the entry bundle.
 *
 * Everything that draws lives behind `./chunk`. All four lazy() calls below use
 * that ONE specifier deliberately: a bundler splits by module, so four
 * components reached through four different specifiers would be four chunks and
 * four round trips on a page that shows all four. One specifier, one chunk,
 * fetched once for the whole page.
 *
 * This file must never import a VALUE from lib/pose. A single static import of
 * the rig or the keyframes here drags them into the initial bundle, which is
 * the failure `scripts/assert-no-mediapipe-in-entry.mjs` now watches for by
 * name. Types only, and `VignetteKind` is a type from a stringly module for
 * exactly that reason.
 *
 * `fallback` arrives already rendered from the server (see static.tsx). React
 * .lazy rather than next/dynamic, specifically so the Suspense fallback can be
 * that server-rendered figure: next/dynamic's `loading` option takes no
 * arguments and cannot see props, which would leave a hole on screen while the
 * chunk fetches. Same reasoning as components/vision.tsx, which this copies.
 *
 * `motionOk` starts false so the server and the first client render agree on
 * the static twin. A reduced-motion visitor never flips it, and so never
 * fetches the chunk at all: motion they did not ask for is not made acceptable
 * by making it slower.
 */

const MissionVignette = lazy(() =>
  import("./chunk").then((m) => ({ default: m.MissionVignette })),
);
const HealthVignette = lazy(() =>
  import("./chunk").then((m) => ({ default: m.HealthVignette })),
);
const FitnessVignette = lazy(() =>
  import("./chunk").then((m) => ({ default: m.FitnessVignette })),
);
const MmaVignette = lazy(() => import("./chunk").then((m) => ({ default: m.MmaVignette })));

const BY_KIND = {
  mission: MissionVignette,
  health: HealthVignette,
  fitness: FitnessVignette,
  mma: MmaVignette,
} as const;

export function Vignette({
  kind,
  fallback,
  className,
}: {
  kind: VignetteKind;
  /** The server-rendered twin. Shown before hydration, during the fetch, and forever under reduced motion. */
  fallback: ReactNode;
  className?: string;
}) {
  const [motionOk, setMotionOk] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotionOk(!mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const Lazy = BY_KIND[kind];

  // The wrapper is rendered by BOTH branches, so the twin and the canvas land
  // in the same box and the swap costs zero layout shift.
  return (
    <div className={className}>
      {motionOk ? (
        <Suspense fallback={fallback}>
          <Lazy />
        </Suspense>
      ) : (
        fallback
      )}
    </div>
  );
}

export type { VignetteKind };
