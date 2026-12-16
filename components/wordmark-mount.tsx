"use client";

import { Suspense, lazy } from "react";

import type { TitleName } from "@/lib/titles";

/**
 * The entry-side half of the wordmark. Deliberately almost empty.
 *
 * Everything that costs anything, the block alphabet and the piece renderer, lives
 * behind this lazy boundary, so the initial bundle pays for a mount and nothing
 * else. Same reasoning as components/vignettes/mount.tsx.
 *
 * No Suspense fallback: the server-rendered word is already on screen behind
 * this, and a placeholder for a decoration would be the decoration arriving
 * twice. The canvas hides that text by setting data-canvas="ready" once it has
 * painted, so the swap has no gap in either direction.
 */
const WordmarkCanvas = lazy(() =>
  import("@/components/wordmark-canvas").then((m) => ({ default: m.WordmarkCanvas })),
);

export function WordmarkMount({ title }: { title?: TitleName } = {}) {
  return (
    <Suspense fallback={null}>
      <WordmarkCanvas title={title} />
    </Suspense>
  );
}
