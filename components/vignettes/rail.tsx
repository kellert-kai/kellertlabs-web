"use client";

import { useEffect, useRef } from "react";

import type { RailDriverProps } from "./rail-mount";
import { add, type Tick } from "./ticker";

/**
 * The register rail: four rows read as one pinned horizontal chapter.
 *
 * The mechanic, stated once so nobody has to infer it from the arithmetic:
 * NATIVE SCROLL IS NEVER TOUCHED. No wheel handler, no preventDefault, no
 * animated window.scrollTo on wheel input. The reader scrolls the page exactly
 * as the browser lets them, a tall spacer holds a sticky viewport open for the
 * duration, and the reader's own scroll position is read (once, by the shared
 * ticker) and turned into one transform on one element. Scrollbar, keyboard,
 * trackpad momentum, find-in-page and screen readers all behave normally
 * because none of them were interfered with. Scroll-jacking is banned by
 * DESIGN.md; this is the opposite of it, and the distinction is the whole
 * design.
 *
 * Everything below is behind the lazy chunk boundary, so a phone, a
 * reduced-motion reader and a short viewport pay nothing for it.
 */

/**
 * Scroll cost of the chapter, in viewport heights.
 *
 *   pin      1.0   the sticky viewport itself, which must be traversed
 *   lead in  0.3   panel 01 sits still while the pin engages
 *   move     3.0   one viewport height of scroll per panel TRANSITION, and
 *                  four panels have three transitions. This is the 1:1 the
 *                  mechanic lives or dies on: one screenful of scrolling moves
 *                  the reader exactly one screenful sideways, so the gesture
 *                  and the result are the same size.
 *   lead out 0.3   panel 04 sits still while the pin releases
 *                  ------
 *                  4.6 viewport heights of document, total
 *
 * That is longer than the Vision pin's 280vh cap, and deliberately so: Vision
 * holds one figure and four short readings, this holds four full rows of body
 * copy that a reader has to actually read. The vertical stack it replaces
 * already measures ~2900px at 1440x900, so the chapter costs about 1.4x the
 * scroll of the section it replaces, not 4x.
 */
const LEAD = 0.3;
const MOVE_PER_TRANSITION = 1;

/**
 * DWELL. What the 4.6 viewport heights are actually being spent on.
 *
 * Mapping travel linearly to scroll is the obvious thing and it is wrong for
 * this content. Linear means the panel is only ever seated at four instants and
 * is halfway between two seats the rest of the time, so the reader spends most
 * of the chapter looking at two half panels: a headline with its left third
 * sheared off does not read as motion, it reads as broken text.
 *
 * So each transition holds its panel still for the first and last 35% of its
 * own scroll span and moves through the middle 30%. Net effect across the
 * chapter: about three quarters of the scroll has a fully seated, fully
 * readable panel, and the moves that separate them are decisive rather than a
 * drift. Text wants to be still while it is being read and quick when it is
 * not, and four rows of body copy want that more than most things.
 *
 * 0.3 was measured first and seated 8 of 10 sampled offsets; 0.35 seats the
 * near misses too. It is the reading, not the sliding, that this chapter is
 * for, so the extra dwell is worth the faster move.
 *
 * The move itself is smoothstep, t*t*(3-2t), whose derivative is zero at both
 * ends. That matters more than the shape: a curve that arrives at the seat with
 * velocity still on it looks like the panel overshot and got caught, and a
 * curve that leaves with a jump looks like a dropped frame. Zero at both ends
 * means the panel settles into the dwell rather than stopping in it.
 */
const DWELL = 0.35;

export function RailDriver({ rootRef, statuses }: RailDriverProps) {
  const fillRef = useRef<HTMLSpanElement>(null);
  const markRefs = useRef<(HTMLLIElement | null)[]>([]);
  const count = statuses.length;

  useEffect(() => {
    const root = rootRef.current;
    const fill = fillRef.current;
    if (!root || !fill) return;

    // The structure is rail-mount.tsx's, walked rather than ref'd, so the mount
    // stays three divs and a lazy() and does not grow a ref for every node.
    const viewport = root.firstElementChild as HTMLElement | null;
    const track = viewport?.firstElementChild as HTMLElement | null;
    if (!viewport || !track) return;

    const panels = Array.from(track.children) as HTMLElement[];
    const n = panels.length;
    // A track that does not hold the panels the index was drawn for would put
    // the marks and the movement out of step. Better to stay vertical.
    if (n < 2 || n !== count) return;

    const marks = markRefs.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let on = false;
    let railHeight = 0;
    let lead = 0;
    let move = 0;
    let travelX = 0;
    let p = 0;
    let active = -1;
    let unsubscribe: (() => void) | null = null;

    /* ------------------------------------------------------------ measuring */

    /**
     * The tallest row's CONTENT height. Each panel's first child is the row's
     * own grid, which is auto-height in both layouts, so this is the height the
     * row actually needs rather than the height the flex box gave it.
     *
     * A forced layout, and deliberately so. It happens at mount, on resize, and
     * when a <details> opens. Never in a frame.
     */
    const tallestPanel = () => {
      let tallest = 0;
      for (const panel of panels) {
        const inner = panel.firstElementChild;
        if (inner) tallest = Math.max(tallest, inner.getBoundingClientRect().height);
      }
      return tallest;
    };

    /* -------------------------------------------------------------- drawing */

    /**
     * Linear scroll progress in, seat position out.
     *
     * `p` runs 0..1 across the whole chapter; multiplying by (n - 1) gives the
     * seat the reader is travelling towards and where they are inside that one
     * transition. The dwell is applied per transition rather than once across
     * the chapter, so every panel gets the same beat regardless of how many
     * there are.
     *
     * Returns a seat index in 0..(n - 1), fractional only while moving.
     */
    const seatAt = (q: number) => {
      const s = q * (n - 1);
      // Clamped to the last transition so that q exactly 1 lands as u = 1 of
      // transition n-2 rather than u = 0 of a transition that does not exist.
      const i = Math.min(Math.floor(s), n - 2);
      const u = s - i;
      if (u <= DWELL) return i;
      if (u >= 1 - DWELL) return i + 1;
      const t = (u - DWELL) / (1 - DWELL * 2);
      return i + t * t * (3 - t * 2);
    };

    const paint = () => {
      const seat = seatAt(p);

      // A transform on a will-change element, never `left`. The custom property
      // rather than an inline `transform` string, so that removing data-rail is
      // enough to drop the transform entirely: a stale inline transform would
      // outrank the stylesheet and leave the vertical stack shifted sideways.
      track.style.setProperty("--rail-x", `${((-seat * travelX) / (n - 1)).toFixed(2)}px`);

      // The fill tracks LINEAR scroll, not the eased seat, and the difference is
      // deliberate. The panels dwell; the reader's scrolling does not. A fill
      // that froze through every dwell would be reporting that a third of the
      // reader's input did nothing, which is exactly the complaint a pinned
      // chapter has to answer. Seat says where you are, fill says how much of
      // the chapter you have spent.
      fill.style.transform = `scaleX(${p.toFixed(4)})`;

      const next = Math.round(seat);
      if (next === active) return;
      // Two attribute writes, and only when the active panel actually changes.
      // Writing all four every frame would be four style invalidations at
      // 120Hz for a value that changes three times in the whole chapter.
      if (active >= 0) marks[active]?.removeAttribute("data-on");
      marks[next]?.setAttribute("data-on", "");
      active = next;
    };

    /**
     * The frame. No layout reads live here, by contract with the ticker.
     *
     * The ticker hands every subscriber the same normalised progress: 0 when
     * the element's top edge reaches the bottom of the viewport, 1 when its
     * bottom edge leaves the top. That is not the number a pin wants, which is
     * how far the reader has scrolled PAST the element's top. But the two are
     * the same measurement in different clothes, and the spacer's height is a
     * number this module set itself, so the conversion is arithmetic rather
     * than a second getBoundingClientRect per frame:
     *
     *   progress = (scrollY + vh - docTop) / (railHeight + vh)
     *   =>  scrollY - docTop = progress * (railHeight + vh) - vh
     *
     * The ticker also owns re-measurement, via its resize listener and its body
     * ResizeObserver, so this stays correct when a disclosure above the
     * register changes the document height. Deriving means never being stale
     * separately from it.
     */
    const onFrame = (tk: Tick) => {
      const passed = tk.progress * (railHeight + tk.vh) - tk.vh;
      const raw = move > 0 ? (passed - lead) / move : 0;
      p = raw < 0 ? 0 : raw > 1 ? 1 : raw;
      paint();
    };

    /* ------------------------------------------------------------- on / off */

    const disable = () => {
      on = false;
      unsubscribe?.();
      unsubscribe = null;
      root.removeAttribute("data-rail");
      root.style.removeProperty("--rail-height");
      track.style.removeProperty("--rail-x");
    };

    /**
     * Commit, measure the committed layout, and unwind if it does not hold.
     * Called at mount, on resize, and after a disclosure changes a panel.
     *
     * The order looks backwards and is not. The fit guard has to compare the
     * tallest row against the space a PINNED viewport would actually give it,
     * and that space is a stack of paddings declared in globals.css. Guessing
     * it from constants here means two files that must agree and no way to
     * notice when they stop, which is the sort of duplication that survives
     * until somebody adjusts one padding and quietly starts clipping a panel.
     * So the rail is switched on, the real box is read, and it is switched back
     * off if the answer is no. All of it inside one task, which is the whole
     * trick: layout is recalculated on demand for the read, but nothing paints
     * until the task ends, so a rail that fails the guard was never on screen.
     */
    const refresh = () => {
      const wasOn = on;
      const wasReading = on && p > 0 && p < 1;
      const row = panels[active] ?? panels[0];

      const vh = window.innerHeight;
      railHeight = Math.round(vh * (1 + LEAD * 2 + (n - 1) * MOVE_PER_TRANSITION));
      lead = LEAD * vh;
      move = (n - 1) * MOVE_PER_TRANSITION * vh;
      root.style.setProperty("--rail-height", `${railHeight}px`);
      root.setAttribute("data-rail", "on");

      // --- the one read pass -------------------------------------------------
      // The track's content box is exactly what a panel has to live in: the
      // pinned viewport less its own padding, less the index and the gap above
      // it. The panel's top padding is the breathing under the hairline it
      // hangs from, and it counts against the same budget.
      const box = track.clientHeight;
      const padTop = parseFloat(getComputedStyle(panels[0]).paddingTop) || 0;
      const tallest = tallestPanel();
      // Panels are one viewport wide each, so the track overhangs by exactly
      // (n - 1) viewports and that is the whole horizontal travel.
      travelX = (n - 1) * viewport.clientWidth;

      if (tallest + padTop > box) {
        disable();
        // The document may have just lost 3.6 viewport heights under a reader
        // who was in the middle of it, so put them back on the row they were
        // reading rather than wherever the browser clamps the scroll to.
        // Explicitly instant: html sets scroll-behavior: smooth, and animating
        // a recovery from a layout change the reader did not ask for is motion
        // nobody caused.
        if (wasReading) row.scrollIntoView({ block: "start", behavior: "auto" });
        return;
      }

      if (wasOn) {
        paint();
      } else {
        on = true;
        // add() measures and delivers one frame synchronously, and the height
        // above is already written, so the first painted x is correct rather
        // than a frame of zero.
        unsubscribe = add({ el: root, onFrame });
      }
    };

    /* ------------------------------------------------------------ listeners */

    let resizeTimer = 0;
    const onResize = () => {
      // Debounced, because refresh() can turn the rail off and a window being
      // dragged across the guard's threshold would otherwise flicker between
      // two layouts on every intermediate pixel.
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(refresh, 150);
    };

    /**
     * A <details> opening makes its panel taller, which can break the fit
     * guard. `toggle` does not bubble, hence capture.
     *
     * One way on purpose: an open fold can turn the rail off, a closing one
     * never turns it back on. Re-pinning the page under a reader who just
     * finished reading a paragraph would be a layout change they did not ask
     * for, at the worst possible moment.
     */
    const onToggle = () => {
      if (on) refresh();
    };

    /**
     * FOCUS. Where this pattern usually fails.
     *
     * Reading order is DOM order and is untouched, so a keyboard reader tabs
     * into panel 03's vignette button while panel 03 is three viewports off to
     * the right. Two separate things then go wrong, and both are handled here.
     *
     * 1. The browser scrolls a newly focused element into view by scrolling its
     *    nearest scroll container, and `overflow: hidden` is still a scroll
     *    container: it refuses the reader a scrollbar, not the engine a
     *    scrollLeft. Left alone it slides the whole track sideways underneath
     *    its own transform and the pin comes apart. So the box is put back to
     *    zero, here and in a scroll listener on the box itself, which is a
     *    correctness backstop on an element that should never scroll rather
     *    than a second driver.
     *
     * 2. Focus is then genuinely off screen, so the WINDOW is scrolled, using
     *    the same native scroll everything else here uses, to the position at
     *    which that panel is the one on screen. Smooth normally, instant under
     *    reduced motion.
     */
    const onFocusIn = (e: FocusEvent) => {
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
      if (!on) return;

      const target = e.target as Node | null;
      if (!target) return;
      let i = -1;
      for (let k = 0; k < n; k++) {
        if (panels[k].contains(target)) {
          i = k;
          break;
        }
      }
      if (i < 0) return;

      // i / (n - 1) is the centre of panel i's dwell, so it is both the scroll
      // position that seats the panel and, within half a dwell either side, the
      // test for whether it is seated already. Tabbing along a panel's own
      // controls must not re-scroll the page under the reader.
      const want = i / (n - 1);
      if (Math.abs(want - p) * (n - 1) < DWELL) return;

      // One read, on a focus event, not in a frame. docTop has to be current:
      // the reader may have tabbed in from far above, where the ticker's
      // clamped progress cannot say where the section is.
      const docTop = root.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({
        top: docTop + lead + want * move,
        behavior: reduce.matches ? "auto" : "smooth",
      });
    };

    const onViewportScroll = () => {
      if (viewport.scrollLeft !== 0) viewport.scrollLeft = 0;
      if (viewport.scrollTop !== 0) viewport.scrollTop = 0;
    };

    window.addEventListener("resize", onResize);
    viewport.addEventListener("focusin", onFocusIn);
    viewport.addEventListener("scroll", onViewportScroll);
    track.addEventListener("toggle", onToggle, true);

    refresh();

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      viewport.removeEventListener("focusin", onFocusIn);
      viewport.removeEventListener("scroll", onViewportScroll);
      track.removeEventListener("toggle", onToggle, true);
      disable();
    };
  }, [rootRef, count]);

  /**
   * The affordance, and the one thing this format owes the register back.
   *
   * The whole argument of the register is that the four rows are structurally
   * identical and therefore DIRECTLY COMPARABLE: three OPEN, one SHIPPING, and
   * the reader draws the conclusion from the table rather than from an
   * adjective. Horizontal travel takes that away, because you can never see two
   * rows at once. So the index carries the comparison instead: every line's
   * number and status, all four on screen for the entire chapter,
   *
   *     01 OPEN     02 OPEN     03 RUNNING     04 SHIPPING
   *
   * which is the table's conclusion in one line. The statuses are printed from
   * lib/register.ts by way of a prop, never typed here, so a line that changes
   * status changes here too or not at all.
   *
   * Status is carried by weight exactly as the rows carry it, SHIPPING at chalk
   * and 600 against chalk-3 at 500, and never by colour. The whole point of the
   * achromatic system is that claims are colourless, and a green SHIPPING chip
   * in the one element that summarises all four claims would be the worst
   * possible place to break it.
   *
   * Mono is allowed under the site's own rule: these are checkable values,
   * printed from the data, and every one of them also appears as real text in
   * the row it describes. That redundancy is why the whole thing is aria-hidden.
   * A screen reader already has all four numbers and all four statuses, in
   * reading order, in the rows; a second copy narrating itself as the reader
   * scrolls would be noise about a visual state that does not apply to them.
   *
   * No dots, no arrows, no autoplay, no drag to scrub. A logbook margin, not a
   * carousel.
   */
  return (
    <div className="rail-index" aria-hidden="true">
      <span className="rail-index-rule" />
      <span ref={fillRef} className="rail-index-fill" />
      <ol className="rail-index-marks">
        {statuses.map((status, i) => (
          <li
            key={i}
            ref={(el) => {
              markRefs.current[i] = el;
            }}
            data-status={status}
            className="rail-mark type-ledger"
          >
            <span className="rail-mark-n">{String(i + 1).padStart(2, "0")}</span>
            <span className="rail-mark-status">{status}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
