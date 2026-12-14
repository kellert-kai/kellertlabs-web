"use client";

import { Suspense, lazy } from "react";

/** The entry-side half of the glass, almost empty, like words-mount.tsx. */
const GlassCanvas = lazy(() =>
  import("@/components/glass-canvas").then((m) => ({ default: m.GlassCanvas })),
);

export function GlassMount() {
  return (
    <Suspense fallback={null}>
      <GlassCanvas />
    </Suspense>
  );
}
