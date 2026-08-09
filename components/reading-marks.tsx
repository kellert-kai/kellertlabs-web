import { poseSvgSpace } from "@/components/pose-svg";
import { L, type Frame } from "@/lib/pose/skeleton";

/**
 * The four reading marks, as static SVG.
 *
 * These mirror the canvas overlays in lib/pose/readings.ts for the
 * reduced-motion and no-JavaScript renders. Without them the static Vision
 * frames carry the reading's WORDS but none of its geometry, which leaves the
 * section's entire argument ("the same thirty three points, read four ways")
 * unmade for exactly the visitors who cannot see the animated version.
 *
 * Server-rendered, zero client JS. The canvas equivalents could not simply be
 * reused: they draw into a 2D context, and reaching for them here would pull
 * the renderer and the readings module into the initial bundle through the
 * Suspense fallback, which is what already blew the budget once.
 *
 * Deliberately simpler than the canvas versions. These are stills, so anything
 * that only reads as motion (the dash march, the impact pulse, the breathing
 * ring) is dropped rather than frozen mid-cycle, where it would look like an
 * artifact rather than a measurement.
 */

const { px, py, scale } = poseSvgSpace;
const CHALK = "#F2F4F5";

/** Matches the canvas reading's load weights so the two versions agree. */
const LOAD: Array<[number, number]> = [
  [L.L_KNEE, 0.9],
  [L.R_KNEE, 0.72],
  [L.L_HIP, 0.55],
  [L.R_HIP, 0.5],
  [L.L_SHOULDER, 0.34],
  [L.R_SHOULDER, 0.3],
  [L.L_ANKLE, 0.62],
  [L.R_ANKLE, 0.48],
];

export function ReadingMarks({ id, frame }: { id: string; frame: Frame }) {
  const x = (i: number) => px(frame.xy[i * 2]);
  const y = (i: number) => py(frame.xy[i * 2 + 1]);
  // Figure height in viewBox units, so weights scale with the figure exactly
  // as they do on canvas.
  const figH = Math.hypot(x(L.L_SHOULDER) - x(L.L_ANKLE), y(L.L_SHOULDER) - y(L.L_ANKLE));

  if (id === "health") {
    return (
      <g>
        {LOAD.map(([j, load]) => (
          <circle
            key={j}
            cx={x(j)}
            cy={y(j)}
            r={figH * 0.03 + figH * 0.075 * load}
            fill={CHALK}
            fillOpacity={0.05 * load}
            stroke={CHALK}
            strokeOpacity={0.16 * (0.5 + load * 0.5)}
            strokeWidth={figH * 0.006}
          />
        ))}
        <text
          x={x(L.L_KNEE) + figH * 0.12}
          y={y(L.L_KNEE)}
          fill={CHALK}
          fillOpacity={0.72}
          fontFamily="var(--font-plex-mono), ui-monospace, monospace"
          fontSize={figH * 0.032}
          fontWeight={500}
        >
          L KNEE 0.90
        </text>
      </g>
    );
  }

  if (id === "fitness") {
    // Four reps, the fourth shallower. The same claim the canvas trace makes,
    // held still: depth falls off on the last rep.
    const w = figH * 1.2;
    const x0 = px(0.5) - w / 2;
    const y0 = py(0.99);
    const h = figH * 0.16;
    const pts = Array.from({ length: 97 }, (_, i) => {
      const u = i / 96;
      const decay = u > 0.72 ? 1 - (u - 0.72) * 1.5 : 1;
      const v = (Math.cos(u * Math.PI * 2 * 4) * 0.5 + 0.5) * decay;
      return `${(x0 + u * w).toFixed(1)},${(y0 - v * h).toFixed(1)}`;
    }).join(" ");
    return (
      <g>
        <line x1={x0} y1={y0} x2={x0 + w} y2={y0} stroke={CHALK} strokeOpacity={0.14} strokeWidth={1} />
        <polyline
          points={pts}
          fill="none"
          stroke={CHALK}
          strokeOpacity={0.7}
          strokeWidth={figH * 0.007}
        />
        <text
          x={x0}
          y={y0 + figH * 0.075}
          fill={CHALK}
          fillOpacity={0.72}
          fontFamily="var(--font-plex-mono), ui-monospace, monospace"
          fontSize={figH * 0.032}
          fontWeight={500}
        >
          REPS 1 2 3 4 DEPTH -18% ON 4
        </text>
      </g>
    );
  }

  if (id === "engineering") {
    const idx = Array.from({ length: 22 }, (_, k) => k + 11);
    return (
      <g fill={CHALK}>
        {idx.map((i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(i)} r={Math.max(0.8, figH * 0.005)} fillOpacity={0.5} />
            <text
              x={x(i) + figH * 0.018}
              y={y(i) - figH * 0.012}
              fillOpacity={0.42}
              fontFamily="var(--font-plex-mono), ui-monospace, monospace"
              fontSize={figH * 0.026}
            >
              {i}
            </text>
          </g>
        ))}
      </g>
    );
  }

  // mma
  return (
    <g>
      <path
        d={`M ${x(L.L_SHOULDER)} ${y(L.L_SHOULDER)} Q ${x(L.L_ELBOW)} ${y(L.L_ELBOW)} ${x(L.L_WRIST)} ${y(L.L_WRIST)}`}
        fill="none"
        stroke={CHALK}
        strokeOpacity={0.5}
        strokeWidth={figH * 0.007}
        strokeDasharray={`${figH * 0.02} ${figH * 0.02}`}
      />
      <circle
        cx={x(L.L_WRIST)}
        cy={y(L.L_WRIST)}
        r={figH * 0.055}
        fill="none"
        stroke={CHALK}
        strokeOpacity={0.34}
        strokeWidth={figH * 0.008}
      />
      <text
        x={x(L.L_WRIST) + figH * 0.08}
        y={y(L.L_WRIST)}
        fill={CHALK}
        fillOpacity={0.72}
        fontFamily="var(--font-plex-mono), ui-monospace, monospace"
        fontSize={figH * 0.032}
        fontWeight={500}
      >
        LEAD 92 ms
      </text>
    </g>
  );
}

export { scale as poseSvgScale };
