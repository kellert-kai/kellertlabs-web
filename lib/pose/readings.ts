import { L, type Frame } from "@/lib/pose/skeleton";
import type { OverlayApi } from "@/lib/pose/renderer";

/**
 * The four readings.
 *
 * Same 33 points, same body, four domains. This is the whole argument of the
 * Vision section, and it only lands if the figure genuinely does not change
 * while the reading does. So these are overlays: nothing here touches the pose.
 *
 * All four draw in chalk. Colour on this page means live measurement, and these
 * are demonstrations of a rendering, not measurements of anyone.
 */

export type Reading = {
  id: string;
  domain: string;
  title: string;
  body: string;
  draw(api: OverlayApi, f: Frame, t: number, alpha: number): void;
};

const CHALK = "#F2F4F5";

/**
 * Canvas font strings cannot use CSS custom properties: Chrome silently rejects
 * `var(--font-plex-mono)` in ctx.font and leaves the context at 10px
 * sans-serif, which is exactly how all four reading labels shipped for a while,
 * tiny and in the wrong face. Resolve the variable once through computed style
 * and cache the family string.
 */
let monoFamily: string | null = null;
function mono(): string {
  monoFamily ??=
    getComputedStyle(document.documentElement).getPropertyValue("--font-plex-mono").trim() ||
    "ui-monospace";
  return monoFamily;
}

function label(api: OverlayApi, x: number, y: number, text: string, alpha: number) {
  const { ctx, figH } = api;
  ctx.font = `500 ${Math.max(9, figH * 0.032)}px ${mono()}, ui-monospace, monospace`;
  ctx.fillStyle = CHALK;
  ctx.globalAlpha = 0.72 * alpha;
  ctx.fillText(text, x, y);
  ctx.globalAlpha = 1;
}

export const READINGS: Reading[] = [
  {
    id: "health",
    domain: "Health",
    title: "Load",
    body: "Where the work is landing, joint by joint. The same points, read as accumulated stress rather than position.",
    draw(api, f, t, alpha) {
      const { ctx, figH } = api;
      // Ring radius stands in for load at each weight-bearing joint. Breathes
      // slowly so it reads as a measurement updating, not a static diagram.
      const joints: Array<[number, number]> = [
        [L.L_KNEE, 0.9],
        [L.R_KNEE, 0.72],
        [L.L_HIP, 0.55],
        [L.R_HIP, 0.5],
        [L.L_SHOULDER, 0.34],
        [L.R_SHOULDER, 0.3],
        [L.L_ANKLE, 0.62],
        [L.R_ANKLE, 0.48],
      ];
      ctx.lineWidth = Math.max(1, figH * 0.006);
      for (const [j, load] of joints) {
        const pulse = 1 + Math.sin(t * 1.6 + j) * 0.06;
        const r = figH * 0.03 + figH * 0.075 * load * pulse;
        ctx.strokeStyle = CHALK;
        ctx.globalAlpha = 0.16 * alpha * (0.5 + load * 0.5);
        ctx.beginPath();
        ctx.arc(api.x(j), api.y(j), r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.05 * alpha * load;
        ctx.fillStyle = CHALK;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      label(api, api.x(L.L_KNEE) + figH * 0.12, api.y(L.L_KNEE), "L KNEE  0.90", alpha);
      label(api, api.x(L.R_KNEE) - figH * 0.34, api.y(L.R_KNEE), "R KNEE  0.72", alpha);
    },
  },
  {
    id: "fitness",
    domain: "Fitness",
    title: "Tempo",
    body: "Not how many. Which rep the form went, and by how much. A count is the least informative thing you can record about a set.",
    draw(api, f, t, alpha) {
      const { ctx, figH, cssW, cssH } = api;
      // A tempo trace along the bottom: the pelvis height over time, which is
      // literally what a squat is. Points are generated, and labelled as such
      // in the section copy.
      const w = Math.min(cssW * 0.72, figH * 1.5);
      const x0 = (cssW - w) / 2;
      const y0 = cssH * 0.9;
      const h = figH * 0.16;
      ctx.strokeStyle = CHALK;
      ctx.globalAlpha = 0.14 * alpha;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + w, y0);
      ctx.stroke();

      ctx.globalAlpha = 0.7 * alpha;
      ctx.lineWidth = Math.max(1, figH * 0.007);
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const phase = u * Math.PI * 2 * 4 - t * 1.1;
        // Fourth rep decays: the depth drops off, which is the point being made.
        const decay = u > 0.72 ? 1 - (u - 0.72) * 1.5 : 1;
        const v = (Math.cos(phase) * 0.5 + 0.5) * decay;
        const x = x0 + u * w;
        const y = y0 - v * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      label(api, x0, y0 + figH * 0.075, "REPS 1 2 3 4    DEPTH -18% ON 4", alpha);
    },
  },
  {
    id: "engineering",
    domain: "Engineering",
    title: "Points",
    body: "Thirty three coordinates, thirty times a second, on the device already in the room. No server, no account, no upload.",
    draw(api, f, t, alpha) {
      const { ctx, figH } = api;
      // The vocabulary itself: every landmark index, drawn small. This is the
      // one reading that shows the raw substrate rather than an interpretation.
      ctx.font = `400 ${Math.max(7, figH * 0.026)}px ${mono()}, ui-monospace, monospace`;
      ctx.fillStyle = CHALK;
      for (let i = 11; i < 33; i++) {
        if (f.vis[i] < 0.4) continue;
        ctx.globalAlpha = 0.42 * alpha;
        ctx.fillText(String(i), api.x(i) + figH * 0.018, api.y(i) - figH * 0.012);
        ctx.globalAlpha = 0.5 * alpha;
        ctx.beginPath();
        ctx.arc(api.x(i), api.y(i), Math.max(0.8, figH * 0.005), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  },
  {
    id: "mma",
    domain: "MMA",
    title: "Intent",
    body: "The same skeleton, read as a strike. Where the hand went, how long it took to get there, and what it cost to return.",
    draw(api, f, t, alpha) {
      const { ctx, figH } = api;
      // An arc traced from the lead shoulder through the elbow to the hand,
      // the path a strike actually takes.
      const sx = api.x(L.L_SHOULDER);
      const sy = api.y(L.L_SHOULDER);
      const ex = api.x(L.L_ELBOW);
      const ey = api.y(L.L_ELBOW);
      const wx = api.x(L.L_WRIST);
      const wy = api.y(L.L_WRIST);

      ctx.strokeStyle = CHALK;
      ctx.setLineDash([figH * 0.02, figH * 0.02]);
      ctx.lineDashOffset = -t * figH * 0.08;
      ctx.lineWidth = Math.max(1, figH * 0.007);
      ctx.globalAlpha = 0.5 * alpha;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(ex, ey, wx, wy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Impact ring at the hand, pulsing on the strike cadence.
      const pulse = (Math.sin(t * 3.2) * 0.5 + 0.5) ** 2;
      ctx.globalAlpha = (0.14 + pulse * 0.4) * alpha;
      ctx.lineWidth = Math.max(1, figH * 0.008);
      ctx.beginPath();
      ctx.arc(wx, wy, figH * (0.035 + pulse * 0.05), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      label(api, wx + figH * 0.08, wy, "LEAD  92 ms", alpha);
    },
  },
];
