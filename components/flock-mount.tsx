"use client";

import { Suspense, lazy } from "react";

/** The entry-side half of the flock, almost empty, like words-mount.tsx. */
const FlockCanvas = lazy(() =>
  import("@/components/flock-canvas").then((m) => ({ default: m.FlockCanvas })),
);

export function FlockMount() {
  return (
    <Suspense fallback={null}>
      <FlockCanvas />
    </Suspense>
  );
}
