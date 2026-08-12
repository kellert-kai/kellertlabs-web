"use client";

import { useEffect, type RefObject } from "react";

import { add, type Tick } from "./ticker";

/**
 * The specimen plate's arrival, scrubbed by scroll position and nothing else.
 *
 * This component renders NOTHING. It receives the plate's wrapper by ref and
 * writes four custom properties onto it; every visual declaration that consumes
 * them, and every resting value, lives in components/specimen-plate.tsx as
 * `var(--plate-*, <resting value>)`. That split is the whole progressive
 * enhancement story: with no JavaScript, with the chunk still in flight, or
 * under prefers-reduced-motion, not one of these properties is ever set, every
 * `var()` falls back, and the plate renders exactly as it did before this file
 * existed. An effect authored the other way round, with `opacity: 0` in the
 * markup and JS to take it away, hands a no-JS visitor a permanently
 * half-arrived plate. The driver may only take the finished state away and give
 * it back.
 *
 * Custom properties rather than four direct style writes because the driver
 * would otherwise have to reach into the plate's DOM by selector, which makes
 * this file the co-owner of markup it cannot see. One element written, one file
 * to read to know what moves.
 *
 * The gesture: a specimen slide, blank, widening from a narrower measure into
 * the exact span of the ledger rule printed above it (the aperture), the
 * specimen resolving onto it, the product's red hairline drawing across the
 * foot the way the ledger rule itself draws, and the mono colour label written
 * last. The direction of every part is horizontal or a fade, on purpose: the
 * plate travels UP through the viewport as it arrives, so any vertical wipe is
 * racing the fold and loses. Measured on a 1440x900 screen, a top-down clip on
 * this plate is below the bottom edge of the window for its entire run and is
 * therefore invisible. Horizontal edges are always on screen whenever any of
 * the plate is.
 */

/**
 * The window, in the ticker's own progress: 0 when the plate's top edge touches
 * the bottom of the viewport, 1 when its bottom edge leaves the top.
 *
 * Progress 0.5 is the plate exactly centred, at every viewport height and every
 * plate height, because both terms of the ratio carry the same `height + vh`.
 * That invariant is what makes these two constants safe to hardcode: finishing
 * at 0.30 finishes the whole choreography a fifth of the plate's travel before
 * it is centred, so nothing is ever moving while the plate is being read. It
 * also lands within a hair of "fully on screen" on a 1440x900 desktop (0.297),
 * and well before it on a phone, so a reader who stops scrolling the moment the
 * plate is completely visible is not left looking at a half-arrived state.
 */
const START = 0.05;
const END = 0.3;

/**
 * Arm only from below. If the chunk lands, or the reader arrives, with the
 * plate already inside the window (a deep link, a restored scroll position, a
 * slow connection), the arrival does not play: it un-seats a plate the reader
 * is already looking at, which is a jump, not an entrance. An arrival you have
 * already missed does not get to run. Scrolling back below the plate re-arms
 * it, because the reader has genuinely put it back off screen.
 */
const ARM = 0.02;

/** The aperture's closed inset, per side, as a percentage of the plate's width. */
const APERTURE = 13;

/**
 * Smoothstep rather than the CSS `--ease-out`. A scrubbed value wants zero
 * velocity at BOTH ends of its segment: a strong ease-out entered at speed
 * snaps, and the reader feels the animation start rather than the plate move.
 * Also clamps, which is what lets `seg` below take a raw unclamped ratio.
 */
const smoothstep = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** One beat of the sequence: 0 before `from`, 1 after `to`, eased between. */
const seg = (a: number, from: number, to: number) => smoothstep((a - from) / (to - from));

export function PlateArrival({ target }: { target: RefObject<HTMLElement | null> }) {
  useEffect(() => {
    const el = target.current;
    if (!el) return;

    const style = el.style;
    let armed = false;
    let wrote = false;

    /**
     * Hand the plate back its finished state. Called at the end of the window,
     * whenever the arrival is disarmed, and on unmount. The last of those is
     * the one that is easy to forget and the one that matters most: flipping
     * the OS reduced-motion switch mid-session unmounts this component, and
     * without the removal the plate would be frozen at whatever four values it
     * was written with.
     */
    const clear = () => {
      if (!wrote) return;
      wrote = false;
      style.removeProperty("--plate-aperture");
      style.removeProperty("--plate-copy");
      style.removeProperty("--plate-registration");
      style.removeProperty("--plate-label");
    };

    const onFrame = (tk: Tick) => {
      if (tk.progress <= ARM) armed = true;

      // Past the window, or never armed: the plate owns itself.
      const a = (tk.progress - START) / (END - START);
      if (!armed || a >= 1) {
        clear();
        return;
      }

      wrote = true;

      // 1. The aperture. A blank slide widening into the ledger rule's measure.
      //    Content is still at zero here, so the two clipped edges never crop a
      //    word: the aperture is over before the copy is legible.
      const inset = (APERTURE * (1 - seg(a, 0, 0.46))).toFixed(2);
      style.setProperty("--plate-aperture", `inset(0 ${inset}% 0 ${inset}%)`);

      // 2. The specimen resolves onto the mounted slide.
      style.setProperty("--plate-copy", seg(a, 0.3, 0.66).toFixed(3));

      // 3. Registered. The product's red hairline draws left to right along the
      //    foot, the same direction and the same gesture as the ledger rule
      //    that opened the section, which is what makes this read as an entry
      //    in the logbook rather than as a card animating in.
      style.setProperty("--plate-registration", `scaleX(${seg(a, 0.56, 0.84).toFixed(4)})`);

      // 4. The label is written last. It is the only mono on the plate and the
      //    only part of it that is a measurement, so it is the part that gets
      //    added once the specimen is mounted, not while it is still moving.
      style.setProperty("--plate-label", seg(a, 0.68, 0.96).toFixed(3));
    };

    // The shared ticker, not a scroll listener and not a second rAF: it reads
    // scrollY once per frame for the whole page, caches this element's geometry
    // instead of measuring it per frame, and parks the loop entirely while the
    // camera owns the main thread. Nothing above measures anything.
    const unsubscribe = add({ el, onFrame });
    return () => {
      unsubscribe();
      clear();
    };
  }, [target]);

  return null;
}
