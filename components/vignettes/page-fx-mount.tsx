"use client";

import { Suspense, lazy, useEffect, useState } from "react";

/**
 * The only piece of the two page-wide effects that is allowed into the entry.
 *
 * Same shape and the same reasoning as mount.tsx: both lazy() calls go through
 * ONE specifier, `./fx-chunk`, so the traveller and the click marks are one
 * chunk and one round trip rather than two. It is a second barrel rather than
 * the vignettes' `./chunk` only because these two effects are global and the
 * vignettes are per section, and a page that shows no vignette at all (the
 * privacy page) should not have to fetch four of them to draw a crosshair.
 *
 * This file must never import a VALUE from lib/pose. One static import of the
 * rig or the keyframes here drags them into the initial bundle, which is the
 * failure `scripts/assert-no-mediapipe-in-entry.mjs` watches for by name.
 *
 * `level` starts at 0 so the server and the first client render agree on
 * nothing at all. Two gates decide where it lands:
 *
 *   0  prefers-reduced-motion. Neither effect renders and the chunk is never
 *      fetched. Both are decoration in the strict sense that no content lives
 *      in them, so there is nothing to degrade to, and a mark that appears and
 *      vanishes with no transition is a flash, which is worse for exactly the
 *      readers the preference is for. Motion nobody asked for is not made
 *      acceptable by making it shorter.
 *   1  narrow. Click marks only. Below 64rem the page is one column, the text
 *      runs the full measure, and there is no margin for a companion figure to
 *      walk in without standing on the copy. Same threshold and the same
 *      argument as the register rail.
 *   2  wide and moving. Both.
 */

const Traveler = lazy(() => import("./fx-chunk").then((m) => ({ default: m.Traveler })));
const ClickMarks = lazy(() => import("./fx-chunk").then((m) => ({ default: m.ClickMarks })));

export function PageFx() {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const room = window.matchMedia("(min-width: 64rem)");
    const apply = () => setLevel(still.matches ? 0 : room.matches ? 2 : 1);
    apply();
    still.addEventListener("change", apply);
    room.addEventListener("change", apply);
    return () => {
      still.removeEventListener("change", apply);
      room.removeEventListener("change", apply);
    };
  }, []);

  if (level === 0) return null;

  // No Suspense fallback: there is nothing on screen to hold a place for, and a
  // placeholder for decoration would be decoration arriving twice.
  return (
    <Suspense fallback={null}>
      <ClickMarks />
      {level === 2 ? <Traveler /> : null}
    </Suspense>
  );
}
