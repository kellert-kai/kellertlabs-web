import { BONES, L, MAJOR_JOINTS, type Frame } from "@/lib/pose/skeleton";
import { composedStillFrame } from "@/lib/pose/autonomous";

/**
 * A pose as static SVG, generated from the same data and the same treatment
 * constants the canvas renderer uses, so the two cannot drift apart.
 *
 * Server Component, zero client JS. Two jobs:
 *   1. it fills the lazy boundary's placeholder box, so the hero is never an
 *      empty rectangle during the animation chunk fetch (the sibling's
 *      sparring-scene-lazy.tsx uses a bare `<div aria-hidden />` here, which
 *      leaves a visible hole on a slow connection), and
 *   2. it is what a visitor with JavaScript disabled sees, which should be a
 *      composed figure rather than nothing at all.
 *
 * It also backs the /dev/poses contact sheet, which is how the keyframes get
 * checked for broken anatomy without depending on a live canvas.
 */

const VB_W = 300;
const VB_H = 400;
// Scale chosen so the figure occupies ~86% of the box height, matching the
// canvas renderer's fit margin, so the swap from SVG to canvas is invisible.
const S = 358;

/**
 * The same coordinate transform the figure uses, exported so a caller can draw
 * an overlay in the figure's space without duplicating the constants. Used by
 * the reduced-motion Vision frames, whose reading marks have to land on the
 * same joints the canvas overlay lands on.
 */
export const poseSvgSpace = {
  viewBox: `0 0 ${VB_W} ${VB_H}`,
  px: (x: number) => (x - 0.5) * S + VB_W / 2,
  py: (y: number) => (y - 0.5) * S + VB_H / 2,
  scale: S,
};

export function PoseSvg({
  frame,
  className,
  idPrefix = "kl",
  overlay,
}: {
  frame?: Frame;
  className?: string;
  idPrefix?: string;
  /** Drawn in the figure's own coordinate space, above the figure. */
  overlay?: React.ReactNode;
}) {
  const f = frame ?? composedStillFrame();

  const px = (x: number) => (x - 0.5) * S + VB_W / 2;
  const py = (y: number) => (y - 0.5) * S + VB_H / 2;

  const seg = (a: number, b: number) => ({
    x1: px(f.xy[a * 2]),
    y1: py(f.xy[a * 2 + 1]),
    x2: px(f.xy[b * 2]),
    y2: py(f.xy[b * 2 + 1]),
  });

  const earSpan = Math.hypot(
    f.xy[L.L_EAR * 2] - f.xy[L.R_EAR * 2],
    f.xy[L.L_EAR * 2 + 1] - f.xy[L.R_EAR * 2 + 1],
  );
  const headR = Math.max(6, earSpan * S * 0.72);
  const headX = px((f.xy[L.L_EAR * 2] + f.xy[L.R_EAR * 2]) / 2);
  const headY = py((f.xy[L.L_EAR * 2 + 1] + f.xy[L.R_EAR * 2 + 1]) / 2);
  const neckX = px((f.xy[L.L_SHOULDER * 2] + f.xy[L.R_SHOULDER * 2]) / 2);
  const neckY = py((f.xy[L.L_SHOULDER * 2 + 1] + f.xy[L.R_SHOULDER * 2 + 1]) / 2);
  const groundY = py(
    Math.max(
      f.xy[L.L_FOOT * 2 + 1],
      f.xy[L.R_FOOT * 2 + 1],
      f.xy[L.L_HEEL * 2 + 1],
      f.xy[L.R_HEEL * 2 + 1],
    ),
  );
  const pelvisX = px((f.xy[L.L_HIP * 2] + f.xy[L.R_HIP * 2]) / 2);
  const gradId = `${idPrefix}-ground`;

  const limbBones = BONES.filter((b) => b[2] === "limb");

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradId} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#212528" stopOpacity="0" />
          <stop offset="0.25" stopColor="#212528" stopOpacity="1" />
          <stop offset="0.75" stopColor="#212528" stopOpacity="1" />
          <stop offset="1" stopColor="#212528" stopOpacity="0" />
        </linearGradient>
      </defs>

      <line
        x1={pelvisX - 130}
        y1={groundY}
        x2={pelvisX + 130}
        y2={groundY}
        stroke={`url(#${gradId})`}
        strokeWidth={1}
      />
      <ellipse cx={pelvisX} cy={groundY} rx={57} ry={4.7} fill="#F2F4F5" opacity={0.11} />

      {/* Pass 1: body mass. Torso is a filled quad, not four thick strokes:
          stroking it left a hard trapezoid outline with a hollow middle that
          read as a paper doll. Group opacity so overlaps composite once. */}
      <g opacity={0.05}>
        <polygon
          points={[L.L_SHOULDER, L.R_SHOULDER, L.R_HIP, L.L_HIP]
            .map((i) => `${px(f.xy[i * 2])},${py(f.xy[i * 2 + 1])}`)
            .join(" ")}
          fill="#F2F4F5"
          stroke="#F2F4F5"
          strokeWidth={10.7}
          strokeLinejoin="round"
        />
        <g stroke="#F2F4F5" strokeWidth={14.3} strokeLinecap="round">
          {limbBones.map((b, i) => (
            <line key={`m${i}`} {...seg(b[0], b[1])} />
          ))}
        </g>
        <ellipse cx={headX} cy={headY} rx={headR * 1.18} ry={headR * 1.32} fill="#F2F4F5" />
      </g>

      {/* Pass 2: the line. */}
      <g stroke="#F2F4F5" strokeWidth={2.47} strokeLinecap="round" strokeLinejoin="round">
        {BONES.map((b, i) => (
          <line key={`l${i}`} {...seg(b[0], b[1])} opacity={b[2] === "extremity" ? 0.8 : 1} />
        ))}
        <line x1={neckX} y1={neckY} x2={headX} y2={headY + headR * 0.85} opacity={0.9} />
        <ellipse cx={headX} cy={headY} rx={headR} ry={headR * 1.1} fill="none" />
      </g>

      <g fill="#F2F4F5">
        {MAJOR_JOINTS.map((i) => (
          <circle key={`j${i}`} cx={px(f.xy[i * 2])} cy={py(f.xy[i * 2 + 1])} r={2.86} />
        ))}
      </g>

      {overlay}
    </svg>
  );
}
