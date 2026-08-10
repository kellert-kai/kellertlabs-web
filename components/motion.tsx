"use client";

import Lenis from "lenis";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

/**
 * The page's whole motion surface, in one file, with no animation library.
 *
 * framer-motion was here first and was removed after measurement: LazyMotion
 * with domAnimation still shipped ~20KB including the layout `projection`
 * engine, which this page never uses, and it blew the JS budget. Everything
 * below is an IntersectionObserver flipping one data attribute, with the actual
 * animation expressed as CSS transitions in globals.css.
 *
 * That is not a downgrade. CSS transitions on opacity, transform and clip-path
 * run on the compositor; framer's animations run on the main thread, which on
 * this page is the same thread that will be running wasm pose inference. The
 * cheaper option is also the one that stays smooth while the camera is on.
 *
 * Reduced motion is handled entirely in CSS, so there is no hook to forget and
 * no hydration mismatch: the media query wins wherever it applies.
 */

/**
 * Fires once, when the element reaches `enterAt` from the bottom of the
 * viewport, or immediately if it is already above the viewport.
 *
 * The enormous top rootMargin is the whole trick.
 *
 * An IntersectionObserver only computes intersections on frames the document
 * actually renders. An element that sits below the viewport on one frame and
 * above it on the next is never once observed as intersecting, so the callback
 * never runs and the content stays at opacity 0 permanently. Testing the
 * entry's bounding rect inside the callback does not help, because the callback
 * is the thing that fails to run. This happens on an anchor jump, on a browser
 * restoring scroll position after reload, on a deep link, and on a hard flick.
 *
 * Extending the root upward by an effectively unbounded amount makes "already
 * scrolled past" a genuinely intersecting state, so the observer fires and the
 * content is visible. The negative bottom margin still holds the reveal until
 * the element is properly on screen.
 *
 * Not verifiable in the headless preview harness, where IntersectionObserver
 * never fires at all (a plain 0px-margin observer on a visible element also
 * returns no callback there). Confirm reveals in a real browser.
 */
function useInView(ref: RefObject<HTMLElement | null>, enterAt = "-12%") {
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: `100000px 0px ${enterAt} 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, enterAt, seen]);

  return seen;
}

/**
 * Sitewide inertial scrolling. Lenis animates the native window scroll, so
 * IntersectionObserver, sticky positioning and scroll listeners all keep
 * working. Never constructed for reduced-motion users: this is not a setting
 * that gets slowed down, it is one that does not exist.
 *
 * lerp 0.09 rather than the sibling's 0.11. This page is heavier and darker and
 * wants a slightly longer tail.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.09 });
    return () => lenis.destroy();
  }, []);
  return null;
}

/**
 * The entrance grammar. Quiet on purpose.
 *
 * The page's motion doctrine is "motion is caused, never ambient": every
 * moving element is triggered by the reader, scroll position, hover, press or
 * the camera, and nothing loops beside text that is merely being read. A
 * section reveal is caused by the reader's scroll reaching it, which is why it
 * is allowed to exist at all, but it still has to stay quiet: if a reveal is
 * the thing you notice about a section, it is too loud.
 */
export function Reveal({
  children,
  className = "",
  delay = 0,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  /** Seconds, to match the old call sites. */
  delay?: number;
  as?: "div" | "section";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);

  return (
    <Tag
      ref={ref}
      className={`reveal ${className}`}
      data-inview={inView ? "true" : "false"}
      style={delay ? ({ "--delay": `${delay}s` } as React.CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}

/**
 * The headline treatment: a clip-path mask that wipes each line upward.
 *
 * Per line, never per letter. Splitting display type into one span per glyph
 * costs a span for every character, breaks text selection and copy, hands
 * screen readers a stream of single letters, and at 168px the letters arrive so
 * far apart that the word stops being a word. The sibling's
 * headline-letters.tsx does exactly this, which is why it is not ported.
 */
export function MaskLines({
  lines,
  className = "",
  delay = 0,
}: {
  lines: string[];
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, "-10%");

  return (
    <span ref={ref} className={className} data-inview={inView ? "true" : "false"}>
      {lines.map((line, i) => (
        <span key={line} className="block overflow-hidden">
          <span
            className="mask-line block"
            style={{ "--delay": `${delay + i * 0.07}s` } as React.CSSProperties}
          >
            {line}
          </span>
        </span>
      ))}
    </span>
  );
}

/**
 * The ledger rule. The signature move, and the only section divider on the site.
 *
 * It carries FACTS, never a label. An earlier version set the section's name in
 * mono on the right, which is both a kicker above a heading and mono worn as a
 * costume for "technical". Now the right side is something a reader could check
 * (a status, a date, a count, an ACN) and the section's identity comes from the
 * headline itself, where it belongs.
 *
 * `index` is optional and only supplied where the sequence is the argument: the
 * four research lines, where "four lines, one shipping" is the whole point, and
 * DARCE as product 01. Numbering every section would be decoration.
 */
export function LedgerRule({
  index,
  fact,
  className = "",
}: {
  index?: string;
  fact: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, "-10%");

  return (
    <div
      ref={ref}
      className={`flex items-center gap-4 ${className}`}
      data-inview={inView ? "true" : "false"}
    >
      {/* These two are the only place the ledger type may not wrap: they anchor
          a hairline that flexes between them. Everything else wraps. */}
      {index ? (
        <span className="type-ledger shrink-0 whitespace-nowrap">{index}</span>
      ) : null}
      <span className="ledger-line" />
      <span className="type-ledger shrink-0 whitespace-nowrap">{fact}</span>
    </div>
  );
}
