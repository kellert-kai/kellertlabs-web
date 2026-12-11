"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * The KL monogram building itself, for the Brand Kit page.
 *
 * Every shape is the official mark's own geometry, copied from
 * kl-brand-assets/svg/kl-mark-light.svg (viewBox 0 0 190 100): it is the logo,
 * not a redrawing of it.
 *
 * The construction follows Kai's Canva construction sheet (design DAHbjI-UZuo,
 * page 1): every measurement is a multiple of x, the gap (10 units). Pillar
 * p = 2x, triangle leg t = 4.5x, height h = 10x, width w = 19x. Crossed boxes
 * are one gap, grey lines are the 45 degree extensions, and the dot is where
 * the K's diagonals meet on the 5x line.
 *
 * Since 2026-12-06 (Kai: "more full screen like darce", no white panel) it is
 * drawn light on the page's black, across nearly the full width, and it works
 * like darce.app's press sheet: pointing at a piece of the mark keeps that
 * piece and its own measurements and fades the rest. It plays once per page
 * load, when it scrolls into view. The motion is CSS (`.logo-build` in
 * globals.css); this component flips `data-play` and `data-focus`. Under
 * reduced motion the CSS shows the finished drawing at once.
 *
 * The build (Kai's pick, 2026-12-09: "Dominoes" with the top triangle
 * sliding out, from the KL logo build artifact) moves rigid pieces only:
 * a square drops into the middle and the L's pillar rises out of it; the two
 * bottom triangles tip over flat out of that pillar like dominoes, left and
 * right, and slide one gap into place; meanwhile the grey full stop and the
 * K pillar's square drop in together and the K pillar rises; then the K's
 * top triangle slides out from behind it. Clip paths keep each piece hidden
 * until it leaves the shape it comes out of.
 */

type PartId = "k-stem" | "k-arm" | "k-leg" | "l-stem" | "l-foot" | "stop";

/** A group of the drawing that belongs to some pieces. While a piece is
 *  pointed at, every group not tagged with it fades back. `of` empty is shared
 *  furniture (the grid), which fades less. */
function Part({ of, focus, children }: { of: PartId[]; focus: PartId | null; children: ReactNode }) {
  const state = focus === null ? "" : of.includes(focus) ? "on" : of.length === 0 ? "dim" : "off";
  return <g className="lb-part" data-state={state}>{children}</g>;
}

function Gap({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect x={x} y={y} width={10} height={10} />
      <line x1={x} y1={y} x2={x + 10} y2={y + 10} />
      <line x1={x + 10} y1={y} x2={x} y2={y + 10} />
    </g>
  );
}

/** One segment of the bottom ruler, ticks and label. */
function Seg({ a, b, label }: { a: number; b: number; label: string }) {
  return (
    <g>
      <line x1={a} y1={110} x2={b} y2={110} />
      <line x1={a} y1={107} x2={a} y2={113} />
      <line x1={b} y1={107} x2={b} y2={113} />
      <text x={(a + b) / 2} y={121}>{label}</text>
    </g>
  );
}

/** One mark on the left ruler. */
function Tick({ y, label }: { y: number; label: string }) {
  return (
    <g>
      <line x1={-12} y1={y} x2={-6} y2={y} />
      <text x={-15} y={y + 1.6} className="lb-end">
        {label}
      </text>
    </g>
  );
}

/** Where the mouse focuses each piece: its column of the drawing, gaps
 *  included, so moving along the mark never drops the focus. */
const AREAS: { id: PartId; x: number; y: number; w: number; h: number }[] = [
  { id: "k-stem", x: -20, y: -20, w: 45, h: 140 },
  { id: "k-arm", x: 25, y: -20, w: 55, h: 70 },
  { id: "k-leg", x: 25, y: 50, w: 55, h: 70 },
  { id: "l-stem", x: 80, y: -20, w: 30, h: 140 },
  { id: "l-foot", x: 110, y: -20, w: 55, h: 140 },
  { id: "stop", x: 165, y: -20, w: 45, h: 140 },
];

const ALL: PartId[] = ["k-stem", "k-arm", "k-leg", "l-stem", "l-foot", "stop"];

export function LogoBuild({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const clip = (name: string) => `url(#lb-${name}-${uid})`;
  const [playing, setPlaying] = useState(false);
  const [focus, setFocus] = useState<PartId | null>(null);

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
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // A mouse only: a touch has no hover, and a tap should scroll.
  const point = (id: PartId) => (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") setFocus(id);
  };
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") setFocus(null);
  };

  const grid = [];
  for (let x = 0; x <= 190; x += 10) grid.push(<line key={`x${x}`} x1={x} y1={-4} x2={x} y2={104} />);
  for (let y = 0; y <= 100; y += 10) grid.push(<line key={`y${y}`} x1={-4} y1={y} x2={194} y2={y} />);

  return (
    <div
      ref={ref}
      className={`logo-build ${className}`}
      data-play={playing ? "true" : "false"}
      data-focus={focus ?? ""}
      onPointerLeave={leave}
    >
      <svg
        viewBox="-30 -22 244 152"
        role="img"
        aria-label="The KL monogram on its construction grid. Every measurement is a multiple of the gap x: pillars 2x, triangles 4.5x, height 10x, width 19x, and a full stop of 2x at 50% grey."
        className="block h-auto w-full"
      >
        <Part of={[]} focus={focus}>
          <g className="lb-grid">{grid}</g>
        </Part>

        <g className="lb-guide">
          {/* The K's 45 degree diagonals, meeting on the 5x line. */}
          <Part of={["k-arm"]} focus={focus}>
            <line x1={80} y1={-5} x2={25} y2={50} />
            <Gap x={75} y={0} />
          </Part>
          <Part of={["k-leg"]} focus={focus}>
            <line x1={25} y1={50} x2={80} y2={105} />
          </Part>
          <Part of={["k-arm", "k-leg"]} focus={focus}>
            <line x1={-4} y1={50} x2={110} y2={50} className="lb-dash" />
            <Gap x={30} y={45} />
            <circle cx={25} cy={50} r={1.6} className="lb-dot" />
          </Part>
          <Part of={["k-stem", "k-leg"]} focus={focus}>
            <Gap x={20} y={90} />
          </Part>
          <Part of={["l-stem", "l-foot"]} focus={focus}>
            <Gap x={105} y={90} />
          </Part>
          {/* The foot: its 45 degree edge, and its top level with the lower
              K's top (5.5x). */}
          <Part of={["l-foot"]} focus={focus}>
            <line x1={115} y1={100} x2={175} y2={40} />
            <line x1={110} y1={55} x2={194} y2={55} className="lb-dash" />
          </Part>
          <Part of={["l-foot", "stop"]} focus={focus}>
            <Gap x={160} y={90} />
          </Part>
        </g>

        <g className="lb-measure">
          <Part of={ALL} focus={focus}>
            <line x1={0} y1={-10} x2={190} y2={-10} />
            <line x1={0} y1={-13} x2={0} y2={-7} />
            <line x1={190} y1={-13} x2={190} y2={-7} />
            <text x={95} y={-14}>w = 19x</text>
          </Part>
          <Part of={["k-stem", "l-stem"]} focus={focus}>
            <line x1={200} y1={0} x2={200} y2={100} />
            <line x1={197} y1={0} x2={203} y2={0} />
            <line x1={197} y1={100} x2={203} y2={100} />
            <text transform="translate(208 50) rotate(90)">h = 10x</text>
          </Part>

          <Part of={["k-stem"]} focus={focus}><Seg a={0} b={20} label="p" /></Part>
          <Part of={["k-stem", "k-arm", "k-leg"]} focus={focus}><Seg a={20} b={30} label="x" /></Part>
          <Part of={["k-arm", "k-leg"]} focus={focus}><Seg a={30} b={75} label="t" /></Part>
          <Part of={["k-arm", "l-stem"]} focus={focus}><Seg a={75} b={85} label="x" /></Part>
          <Part of={["l-stem"]} focus={focus}><Seg a={85} b={105} label="p" /></Part>
          <Part of={["l-stem", "l-foot"]} focus={focus}><Seg a={105} b={115} label="x" /></Part>
          <Part of={["l-foot"]} focus={focus}><Seg a={115} b={160} label="t" /></Part>
          <Part of={["l-foot", "stop"]} focus={focus}><Seg a={160} b={170} label="x" /></Part>
          <Part of={["stop"]} focus={focus}><Seg a={170} b={190} label="p" /></Part>

          <Part of={["k-stem", "l-stem"]} focus={focus}>
            <line x1={-9} y1={0} x2={-9} y2={100} />
          </Part>
          <Part of={["k-stem", "k-arm", "l-stem"]} focus={focus}><Tick y={0} label="0" /></Part>
          <Part of={["k-arm"]} focus={focus}><Tick y={45} label="4.5x" /></Part>
          <Part of={["k-leg", "l-foot"]} focus={focus}><Tick y={55} label="5.5x" /></Part>
          <Part of={["stop"]} focus={focus}><Tick y={80} label="8x" /></Part>
          <Part of={ALL} focus={focus}><Tick y={100} label="10x" /></Part>
        </g>

        {/* The mark itself, piece by piece. Clips: above the baseline (and
            below the drawing's top edge), left of the L pillar, right of the
            L pillar, right of the K pillar. */}
        <defs>
          <clipPath id={`lb-g-${uid}`}><rect x={-60} y={-22} width={280} height={122} /></clipPath>
          <clipPath id={`lb-lm-${uid}`}><rect x={-60} y={-60} width={145} height={200} /></clipPath>
          <clipPath id={`lb-rm-${uid}`}><rect x={105} y={-60} width={140} height={200} /></clipPath>
          <clipPath id={`lb-rl-${uid}`}><rect x={20} y={-60} width={225} height={200} /></clipPath>
        </defs>
        <Part of={["l-stem"]} focus={focus}>
          <g clipPath={clip("g")}>
            <g className="lb-drop lb-drop-mid">
              <rect className="lb-piece lb-sink lb-sink-mid" x={85} y={80} width={20} height={20} />
            </g>
            <rect className="lb-piece lb-4" x={85} y={0} width={20} height={100} />
          </g>
        </Part>
        <Part of={["k-stem"]} focus={focus}>
          <g clipPath={clip("g")}>
            <g clipPath={clip("lm")}>
              <g className="lb-drop lb-drop-end">
                <rect className="lb-piece lb-sink lb-sink-end" x={0} y={80} width={20} height={20} />
              </g>
            </g>
            <rect className="lb-piece lb-1" x={0} y={0} width={20} height={100} />
          </g>
        </Part>
        <Part of={["k-arm"]} focus={focus}>
          <g clipPath={clip("rl")}>
            <polygon className="lb-piece lb-2" points="30,0 75,0 30,45" />
          </g>
        </Part>
        <Part of={["k-leg"]} focus={focus}>
          <g clipPath={clip("g")}>
            <g clipPath={clip("lm")}>
              <g className="lb-slide lb-slide-l">
                <polygon className="lb-piece lb-3" points="30,55 30,100 75,100" />
              </g>
            </g>
          </g>
        </Part>
        <Part of={["l-foot"]} focus={focus}>
          <g clipPath={clip("g")}>
            <g clipPath={clip("rm")}>
              <g className="lb-slide lb-slide-r">
                <polygon className="lb-piece lb-5" points="115,100 160,100 160,55" />
              </g>
            </g>
          </g>
        </Part>
        <Part of={["stop"]} focus={focus}>
          <g clipPath={clip("g")}>
            <g className="lb-drop lb-drop-end">
              <rect className="lb-piece lb-stop" x={170} y={80} width={20} height={20} />
            </g>
          </g>
        </Part>

        {/* The mouse areas: invisible, on top. */}
        <g className="lb-areas" aria-hidden="true">
          {AREAS.map((a) => (
            <rect key={a.id} x={a.x} y={a.y} width={a.w} height={a.h} onPointerEnter={point(a.id)} />
          ))}
        </g>
      </svg>
    </div>
  );
}
