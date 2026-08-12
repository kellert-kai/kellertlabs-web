"use client";

import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The entry-side half of the specimen plate's arrival. Everything that computes
 * anything lives behind `./chunk`, the same specifier the four vignettes use,
 * so this adds no chunk and no extra round trip: by the time a reader reaches
 * the plate the Mission vignette near the top of the page has already fetched
 * it.
 *
 * Copied from mount.tsx, with one deliberate difference. There, the lazy canvas
 * REPLACES a server-rendered twin, so the twin is the Suspense fallback. Here
 * there is no twin, because the plate's resting state is the plate itself: the
 * wrapper and its children are rendered by both branches, always, and the lazy
 * side is a behaviour that returns null and writes custom properties onto the
 * wrapper by ref. That keeps the plate's markup mounted through the swap (no
 * churn, no re-created anchor, no lost text selection) and it makes the no-JS
 * case free rather than merely handled.
 *
 * `motionOk` starts false so the server and the first client render agree. A
 * reduced-motion reader never flips it and therefore never fetches the chunk:
 * motion nobody asked for is not made acceptable by making it slower. It is
 * watched rather than read once, so toggling the OS setting takes effect live,
 * which is also why the driver removes its properties on unmount.
 */

const PlateArrival = lazy(() =>
  import("./chunk").then((m) => ({ default: m.PlateArrival })),
);

export function Arrival({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [motionOk, setMotionOk] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotionOk(!mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
      {motionOk ? (
        <Suspense fallback={null}>
          <PlateArrival target={ref} />
        </Suspense>
      ) : null}
    </div>
  );
}
