/**
 * The curve the flock's line follows down the home page (Kai, 2026-12-13).
 * It lives here once, so the flock (components/flock-canvas.tsx) and the
 * title cells that leave the line to form each heading
 * (components/wordmark-canvas.tsx) are on the same curve at the same moment.
 * Everything is in page coordinates: y = 0 at the top of the document.
 */

/** Radians of turn per pixel travelled down the page: one turn every 320px. */
const TURN = (Math.PI * 2) / 320;
/** Radians per second the spiral turns when nothing else moves. */
const SPIN = 0.9;
/** Pixels of page for the centre line to swing across and back. */
const SWAY = 1700;

/** How far the spiral swings either side of its centre line. */
export function flockReach(w: number): number {
  return Math.min(110, Math.max(22, w * 0.085));
}

/** The centre line at page height `y` on a page `w` wide. */
export function flockCentre(y: number, w: number): number {
  // A phone has no room to swing wide: a narrower sway keeps the line off
  // the screen's edges.
  return w / 2 + Math.sin((y / SWAY) * Math.PI * 2) * w * (w < 640 ? 0.2 : 0.24);
}

/** The spiral's angle at page height `y`, `t` seconds in. */
export function flockAngle(y: number, t: number): number {
  return y * TURN - t * SPIN;
}

/** Where the line is at page height `y`: centre line plus the spiral. */
export function flockX(y: number, w: number, t: number): number {
  return flockCentre(y, w) + Math.cos(flockAngle(y, t)) * flockReach(w);
}
