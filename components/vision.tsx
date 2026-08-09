"use client";

import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";

/**
 * Chooses between the pinned sequence and the static stack.
 *
 * `fallback` arrives already rendered from the server (see vision-static.tsx),
 * so none of the pose code reaches the client bundle through this path. This
 * component's entire client-side job is to answer one media query.
 *
 * React.lazy rather than next/dynamic, specifically so the Suspense fallback
 * can be that server-rendered stack. next/dynamic's `loading` option takes no
 * arguments and cannot see props, which would leave a 280vh hole on screen
 * while the chunk fetches.
 *
 * Under reduced motion the pin is REMOVED, not slowed. A scroll-driven sequence
 * with no unpinned fallback is an accessibility failure rather than a
 * preference: the content exists only inside the animation, so slowing the
 * animation still leaves the reader trapped in it.
 *
 * `motionOk` starts false so the server and the first client render agree on
 * the static stack. Reduced-motion visitors then never flip it, and never fetch
 * the sequence chunk at all.
 */
const VisionSequence = lazy(() =>
  import("@/components/vision-sequence").then((m) => ({ default: m.VisionSequence })),
);

export function Vision({ fallback }: { fallback: ReactNode }) {
  const [motionOk, setMotionOk] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotionOk(!mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  if (!motionOk) return <>{fallback}</>;

  return (
    <Suspense fallback={fallback}>
      <VisionSequence />
    </Suspense>
  );
}
