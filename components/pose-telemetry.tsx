"use client";

import { useEffect, useRef, useState } from "react";

import { readout, subscribe, telemetry } from "@/lib/pose/telemetry";

/**
 * The Engineering line's "what exists" field, rendered live from the engine
 * driving the hero rather than from a string.
 *
 * This is the answer to the register's credibility problem in one gesture:
 * three of the four lines have nothing to show, and Engineering's evidence is
 * the page the reader is currently looking at.
 *
 * Two rules it has to keep:
 *
 * 1. Zero React state per frame. The numbers are written straight to a text
 *    node on a 4Hz interval. Per-frame setState here would put a re-render on
 *    the same thread as wasm inference.
 * 2. Colour only while live. `--color-live` means something is being measured
 *    right now, and the whole achromatic argument collapses if it appears while
 *    the engine is idle.
 */
export function PoseTelemetry() {
  const ref = useRef<HTMLSpanElement>(null);
  const [live, setLive] = useState(() => telemetry.state === "live");

  useEffect(() => {
    // State transitions are pushed. They happen about five times a session, so
    // React is the right tool for the colour flip.
    const unsubscribe = subscribe((t) => setLive(t.state === "live"));

    // The numbers are polled. 4Hz is fast enough to read as live and slow
    // enough to actually read; at 24Hz a changing digit is illegible noise.
    const paint = () => {
      if (ref.current) ref.current.textContent = readout(telemetry);
    };
    paint();
    const timer = window.setInterval(paint, 250);

    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, []);

  return (
    <>
      The figure at the top of this page, running in your browser.{" "}
      <span
        ref={ref}
        // Tabular figures so a ticking frame rate never reflows the sentence
        // it sits inside.
        className={`type-data mt-3 block transition-colors duration-200 ${
          live ? "text-live" : "text-chalk-3"
        }`}
      />
    </>
  );
}
