"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The KL monogram building itself, for the Brand Kit page.
 *
 * Every shape is the official mark's own geometry, copied from
 * kl-brand-assets/svg/kl-mark-light.svg (viewBox 0 0 190 100): it is the logo,
 * not a redrawing of it. Around it sit the construction marks the README
 * defines: the 10-unit grid, the 20-unit clear space (one pillar width) and the
 * full stop at 50%.
 *
 * It plays once when it scrolls into view and can be replayed. The motion is
 * all CSS (`.logo-build` in globals.css); this component only flips
 * `data-play`. Under reduced motion the CSS shows the finished drawing at once.
 */
export function LogoBuild() {
  const ref = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPlaying(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const grid = [];
  for (let x = -20; x <= 210; x += 10) grid.push(<line key={`x${x}`} x1={x} y1={-20} x2={x} y2={120} />);
  for (let y = -20; y <= 120; y += 10) grid.push(<line key={`y${y}`} x1={-20} y1={y} x2={210} y2={y} />);

  return (
    <div ref={ref} className="logo-build" data-play={playing ? "true" : "false"}>
      <svg
        key={run}
        viewBox="-34 -34 258 168"
        role="img"
        aria-label="The KL monogram on its construction grid: two pillars, three triangles and a full stop at half opacity, with 20 units of clear space on every side."
        className="h-auto w-full"
      >
        <g className="lb-grid">{grid}</g>

        {/* Clear space: one pillar (20 units) on every side. */}
        <rect className="lb-clear" x={-20} y={-20} width={230} height={140} />
        <g className="lb-measure">
          <line x1={-20} y1={-27} x2={0} y2={-27} />
          <text x={-10} y={-29.5}>20</text>
          <line x1={0} y1={128} x2={190} y2={128} />
          <text x={95} y={133.5}>190</text>
          <line x1={-27} y1={0} x2={-27} y2={100} />
          <text x={-31} y={50} className="lb-measure-v">100</text>
        </g>

        {/* The mark itself, piece by piece. */}
        <rect className="lb-piece lb-1" x={0} y={0} width={20} height={100} />
        <polygon className="lb-piece lb-2" points="30,0 75,0 30,45" />
        <polygon className="lb-piece lb-3" points="30,55 30,100 75,100" />
        <rect className="lb-piece lb-4" x={85} y={0} width={20} height={100} />
        <polygon className="lb-piece lb-5" points="115,100 160,100 160,55" />
        <rect className="lb-piece lb-stop" x={170} y={80} width={20} height={20} />
      </svg>

      <button
        type="button"
        className="type-label lb-replay"
        onClick={() => {
          setRun((n) => n + 1);
          setPlaying(true);
        }}
      >
        Replay
      </button>
    </div>
  );
}
