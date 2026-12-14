"use client";

import { Suspense, lazy } from "react";

/**
 * The entry-side half of the shape field wallpaper. Almost empty on purpose,
 * like components/words-mount.tsx: the renderer lives behind this lazy
 * boundary, so the initial bundle pays for a mount and nothing else (the
 * 125 KB gate counts initial JS only).
 */
const ShapeField = lazy(() =>
  import("@/components/shape-field").then((m) => ({ default: m.ShapeField })),
);

export function ShapeFieldMount() {
  return (
    <Suspense fallback={null}>
      <ShapeField />
    </Suspense>
  );
}
