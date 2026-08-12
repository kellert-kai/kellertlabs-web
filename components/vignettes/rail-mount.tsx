"use client";

import {
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import type { RegisterStatus } from "@/lib/register";

/**
 * The entry-side half of the register rail. Wrappers, and the decision to
 * enhance. Nothing that moves.
 *
 * This file ships in the initial bundle, so it is deliberately almost empty:
 * three divs, two media queries and one lazy(). Everything that measures,
 * subscribes or draws lives in ./rail behind the SAME `./chunk` specifier the
 * four vignettes already use, which is what keeps the whole vignette system one
 * chunk and one round trip instead of five. Never import a value from lib/pose
 * here, and never import ./rail directly: both would drag the lazy side into
 * the entry, which the build gate fails on by name.
 *
 * The markup below is rendered in EVERY case, enhanced or not, and carries no
 * layout of its own until the driver sets data-rail="on". So the server output,
 * the first client render, a phone, a reduced-motion reader and a viewport too
 * short for a pinned panel all get the identical vertical stack the register has
 * always been. The rail is an addition to a page that already works, not a
 * layout the page depends on.
 *
 * `enhance` starts false so the server and the first client render agree, the
 * same reason mount.tsx starts `motionOk` false. A reduced-motion reader never
 * flips it and therefore never fetches the chunk: motion nobody asked for is not
 * made acceptable by arriving late.
 *
 * The two preconditions checked here are the cheap ones. The third, that the
 * tallest row actually FITS inside a pinned viewport, needs a measurement and
 * lives in the driver.
 */

const RailDriver = lazy(() => import("./chunk").then((m) => ({ default: m.RailDriver })));

/**
 * Below this the page stays vertical, permanently. A register row does not fit
 * a phone viewport at any type size, and a pinned horizontal chapter on a phone
 * is a hostage situation rather than a reading experience. 64rem is the site's
 * lg, the same breakpoint at which the row grid becomes twelve columns.
 */
const MIN_WIDTH = "(min-width: 64rem)";

export function Rail({
  children,
  statuses,
  className = "",
}: {
  children: ReactNode;
  /**
   * One status per panel, in panel order, straight from lib/register.ts. The
   * driver prints them into the rail index, which is how the chapter keeps the
   * register's four-lines-one-shipping comparison on screen while the rows
   * themselves can only be seen one at a time. Passed down rather than imported
   * on the lazy side so the register data stays in the server payload it is
   * already in, and costs the chunk nothing.
   */
  statuses: readonly RegisterStatus[];
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [enhance, setEnhance] = useState(false);

  useEffect(() => {
    const wide = window.matchMedia(MIN_WIDTH);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Both are read live rather than at mount. A window dragged across the
    // breakpoint, or the OS preference flipped while the page is open, has to
    // turn the rail off cleanly, and unmounting the driver is how it does that:
    // the driver's cleanup removes the attribute and the stack returns.
    const apply = () => setEnhance(wide.matches && !reduce.matches);
    apply();
    wide.addEventListener("change", apply);
    reduce.addEventListener("change", apply);
    return () => {
      wide.removeEventListener("change", apply);
      reduce.removeEventListener("change", apply);
    };
  }, []);

  return (
    <div ref={rootRef} className={`rail ${className}`}>
      <div className="rail-viewport">
        <div className="rail-track">{children}</div>
        {enhance ? (
          <Suspense fallback={null}>
            <RailDriver rootRef={rootRef} statuses={statuses} />
          </Suspense>
        ) : null}
      </div>
    </div>
  );
}

export type RailDriverProps = {
  rootRef: RefObject<HTMLDivElement | null>;
  statuses: readonly RegisterStatus[];
};
