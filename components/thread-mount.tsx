"use client";

import { Suspense, lazy } from "react";

/** The entry-side half of the thread, almost empty, like words-mount.tsx. */
const ThreadCanvas = lazy(() =>
  import("@/components/thread-canvas").then((m) => ({ default: m.ThreadCanvas })),
);

export function ThreadMount() {
  return (
    <Suspense fallback={null}>
      <ThreadCanvas />
    </Suspense>
  );
}
