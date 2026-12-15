"use client";

import { Suspense, lazy } from "react";

/**
 * The entry-side half of the words canvas. Deliberately almost empty, like
 * components/wordmark-mount.tsx: the block alphabet and the renderer live behind this
 * lazy boundary so the initial bundle pays for a mount and nothing else.
 *
 * No fallback: the server-rendered h1 is already on screen, and the canvas
 * hides it only once it has painted.
 */
const WordsCanvas = lazy(() =>
  import("@/components/words-canvas").then((m) => ({ default: m.WordsCanvas })),
);

export function WordsMount() {
  return (
    <Suspense fallback={null}>
      <WordsCanvas />
    </Suspense>
  );
}
