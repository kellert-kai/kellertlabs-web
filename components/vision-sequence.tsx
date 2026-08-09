"use client";

import { useEffect, useRef, useState } from "react";

import { createAutonomousPlayer } from "@/lib/pose/autonomous";
import { READINGS } from "@/lib/pose/readings";
import { createRenderer } from "@/lib/pose/renderer";
import { createFrame } from "@/lib/pose/skeleton";

/**
 * The Vision sequence: one body, four readings.
 *
 * A sticky viewport holds the figure while the page scrolls past it, and the
 * READING morphs through four states. The figure itself never changes. That is
 * the argument: the same thirty three points describe a squat, a gait cycle, a
 * jab and a limp, so the four domains are not four problems.
 *
 * Capped at 280vh of scroll. A pin that outstays its welcome is the single most
 * common way a scroll sequence turns from impressive into hostage-taking.
 */
const PIN_VH = 280;

export function VisionSequence() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const renderer = createRenderer(canvas);
    const player = createAutonomousPlayer();
    const frame = createFrame();

    // Scroll progress is read from the wrapper on each frame rather than from a
    // scroll listener. Lenis animates the native scroll, so this stays correct
    // without subscribing to anything.
    const progress = { v: 0 };
    let raf = 0;
    let last = 0;
    let loopTime = 0;
    let running = false;
    let currentIndex = -1;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!last) last = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      loopTime += dt;

      const rect = wrap.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      progress.v = span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0;

      // Four equal bands, with a cross-fade in the last 18% of each so a
      // reading dissolves into the next rather than switching.
      const scaled = progress.v * READINGS.length;
      const index = Math.min(READINGS.length - 1, Math.floor(scaled));
      const within = scaled - index;
      const fadeOut = within > 0.82 ? 1 - (within - 0.82) / 0.18 : 1;
      const next = index + 1 < READINGS.length ? index + 1 : -1;
      const fadeIn = within > 0.82 ? (within - 0.82) / 0.18 : 0;

      if (index !== currentIndex) {
        currentIndex = index;
        setActive(index);
      }

      player.sample(loopTime, frame);
      renderer.draw(frame, {
        mode: "idle",
        intro: 1,
        dt,
        overlay: (api) => {
          READINGS[index].draw(api, frame, loopTime, fadeOut);
          if (next >= 0 && fadeIn > 0) READINGS[next].draw(api, frame, loopTime, fadeIn);
        },
      });
    };

    const start = () => {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    renderer.resize();
    player.sample(0, frame);
    renderer.draw(frame, {
      mode: "idle",
      intro: 1,
      dt: 0,
      overlay: (api) => READINGS[0].draw(api, frame, 0, 1),
    });

    let onScreen = false;
    let visible = !document.hidden;
    const sync = () => (onScreen && visible ? start() : stop());
    const io = new IntersectionObserver(
      ([e]) => {
        onScreen = e.isIntersecting;
        sync();
      },
      { threshold: 0 },
    );
    io.observe(wrap);
    const onVis = () => {
      visible = !document.hidden;
      last = 0;
      sync();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      renderer.destroy();
    };
  }, []);

  return (
    <div ref={wrapRef} style={{ height: `${PIN_VH}vh` }} className="relative">
      <div className="sticky top-0 flex h-svh flex-col justify-center">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="relative aspect-square w-full lg:col-span-6 lg:aspect-4/5">
            <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
          </div>

          <div className="lg:col-span-6 lg:pl-8">
            {/* One live region for the whole sequence, so a screen reader hears
                the reading change once rather than four headings appearing. */}
            <div aria-live="polite" aria-atomic="true">
              {/* A ledger rule, not a kicker. Same reason as everywhere else:
                  a label stacked above a heading is DARCE's move, and this one
                  carries a real index, so it gets the hairline. */}
              <div className="flex items-center gap-4">
                <span className="type-ledger shrink-0 whitespace-nowrap">
                  Reading {active + 1} / {READINGS.length}
                </span>
                <span className="h-px flex-1 bg-line-lit" />
                <span className="type-ledger shrink-0 whitespace-nowrap">
                  {READINGS[active].domain}
                </span>
              </div>
              <h3 className="type-display-2 mt-5 text-chalk">{READINGS[active].title}</h3>
              <p className="type-body mt-6 max-w-[38ch]">{READINGS[active].body}</p>
            </div>

            <ol className="mt-10 flex gap-2" aria-hidden="true">
              {READINGS.map((r, i) => (
                <li
                  key={r.id}
                  className={`h-px flex-1 transition-colors duration-300 ${
                    i <= active ? "bg-chalk-3" : "bg-line"
                  }`}
                />
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
