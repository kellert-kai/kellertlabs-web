"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The KL monogram building itself, for the Brand Kit page.
 *
 * Every shape is the official mark's own geometry, copied from
 * kl-brand-assets/svg/kl-mark-light.svg (viewBox 0 0 190 100): it is the logo,
 * not a redrawing of it.
 *
 * The construction around it follows Kai's Canva construction sheet (design
 * DAHbjI-UZuo, page 1, 2026-12-06): every measurement is a multiple of x, the
 * gap (10 units). Pillar p = 2x, triangle leg t = 4.5x, height h = 10x, width
 * w = 19x. Crossed boxes are one gap, grey lines are the 45 degree extensions,
 * and the dot is where the K's diagonals meet on the 5x line. Black on white,
 * like the sheet.
 *
 * It plays once when it scrolls into view and can be replayed. The motion is
 * all CSS (`.logo-build` in globals.css); this component only flips
 * `data-play`. Under reduced motion the CSS shows the finished drawing at once.
 */

const BOTTOM: [number, number, string][] = [
  [0, 20, "p"],
  [20, 30, "x"],
  [30, 75, "t"],
  [75, 85, "x"],
  [85, 105, "p"],
  [105, 115, "x"],
  [115, 160, "t"],
  [160, 170, "x"],
  [170, 190, "p"],
];

const LEFT: [number, string][] = [
  [0, "0"],
  [45, "4.5x"],
  [55, "5.5x"],
  [80, "8x"],
  [100, "10x"],
];

/** One-gap boxes, crossed, where the sheet marks them. */
const GAPS: [number, number][] = [
  [20, 90],
  [75, 0],
  [30, 45],
  [105, 90],
  [160, 90],
];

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
  for (let x = 0; x <= 190; x += 10) grid.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={100} />);
  for (let y = 0; y <= 100; y += 10) grid.push(<line key={`y${y}`} x1={0} y1={y} x2={190} y2={y} />);

  return (
    <div ref={ref} className="logo-build" data-play={playing ? "true" : "false"}>
      <svg
        key={run}
        viewBox="-30 -20 244 150"
        role="img"
        aria-label="The KL monogram on its construction grid. Every measurement is a multiple of the gap x: pillars 2x, triangles 4.5x, height 10x, width 19x, and a full stop of 2x at 50% grey."
        className="h-auto w-full"
      >
        <g className="lb-grid">{grid}</g>

        <g className="lb-guide">
          {/* 45 degree extensions: the K's diagonals meet on the 5x line. */}
          <line x1={80} y1={-5} x2={25} y2={50} />
          <line x1={25} y1={50} x2={80} y2={105} />
          <line x1={115} y1={100} x2={175} y2={40} />
          {/* The mirror line (5x) and foot top = lower K top (5.5x). */}
          <line x1={-4} y1={50} x2={194} y2={50} className="lb-dash" />
          <line x1={110} y1={55} x2={194} y2={55} className="lb-dash" />
          {GAPS.map(([x, y]) => (
            <g key={`${x}-${y}`}>
              <rect x={x} y={y} width={10} height={10} />
              <line x1={x} y1={y} x2={x + 10} y2={y + 10} />
              <line x1={x + 10} y1={y} x2={x} y2={y + 10} />
            </g>
          ))}
          <circle cx={25} cy={50} r={1.6} className="lb-dot" />
        </g>

        <g className="lb-measure">
          {/* w = 19x across the top. */}
          <line x1={0} y1={-9} x2={190} y2={-9} />
          <line x1={0} y1={-12} x2={0} y2={-6} />
          <line x1={190} y1={-12} x2={190} y2={-6} />
          <text x={95} y={-12}>w = 19x</text>

          {/* h = 10x down the right. */}
          <line x1={199} y1={0} x2={199} y2={100} />
          <line x1={196} y1={0} x2={202} y2={0} />
          <line x1={196} y1={100} x2={202} y2={100} />
          <text transform="translate(206 50) rotate(90)">h = 10x</text>

          {/* Bottom ruler: p x t x p x t x p. */}
          <line x1={0} y1={110} x2={190} y2={110} />
          {BOTTOM.map(([a, b, label]) => (
            <g key={a}>
              <line x1={a} y1={107} x2={a} y2={113} />
              <text x={(a + b) / 2} y={120}>{label}</text>
            </g>
          ))}
          <line x1={190} y1={107} x2={190} y2={113} />

          {/* Left ruler: 0, 4.5x, 5.5x, 8x, 10x. */}
          <line x1={-9} y1={0} x2={-9} y2={100} />
          {LEFT.map(([y, label]) => (
            <g key={y}>
              <line x1={-12} y1={y} x2={-6} y2={y} />
              <text x={-14} y={y + 1.8} className="lb-end">
                {label}
              </text>
            </g>
          ))}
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
