/**
 * THE HELIX: the shape the flock's line takes down the home page.
 *
 * Kai, 2026-12-14: "Design helix but as spinning and built the page around
 * it so the spiral is always on screen." So the line is a double helix
 * pinned to the SCREEN, in a lane of its own down the right edge, and the
 * page is laid out around that lane (app/globals.css, --helix-lane): no
 * tile, book or line of text sits in it. It spins on its own, and its twist
 * is tied to the page, so scrolling turns it like a screw.
 *
 * It lives here once, so the flock (components/flock-canvas.tsx) and the
 * title cells that leave it to form each heading
 * (components/wordmark-canvas.tsx) are on the same helix at the same moment.
 * Every function takes SCREEN coordinates (y = 0 at the top of the screen)
 * plus the page's scroll position.
 *
 * Until 2026-12-14 the line was a single spiral swinging across the middle of
 * the page, fixed to the page, which put it behind the tiles and the books.
 */

/** Radians of turn per pixel of page: one full turn every 320px. */
const TURN = (Math.PI * 2) / 320;
/** Radians per second the helix turns when nothing else moves. */
const SPIN = 0.9;
/** Below this width the page is laid out for a phone. */
const PHONE = 640;

/**
 * The lane's width: the strip down the right edge kept for the helix. Keep in
 * step with --helix-lane in app/globals.css, which reserves it in the layout.
 */
export function helixLane(w: number): number {
  return w < PHONE ? 56 : Math.min(210, Math.max(120, w * 0.12));
}

/** The helix's axis: the middle of the lane. */
export function helixAxis(w: number): number {
  return w - helixLane(w) / 2;
}

/** How far each strand swings either side of the axis. */
export function helixReach(w: number): number {
  return helixLane(w) * 0.34;
}

/**
 * The first strand's angle at screen height `y`, with the page scrolled
 * `scroll` pixels, `t` seconds in. The second strand is half a turn on.
 */
export function helixAngle(y: number, scroll: number, t: number): number {
  return (y + scroll) * TURN - t * SPIN;
}

/** Where a strand (0 or 1) is at screen height `y`. */
export function helixX(y: number, scroll: number, w: number, t: number, strand = 0): number {
  return helixAxis(w) + Math.cos(helixAngle(y, scroll, t) + strand * Math.PI) * helixReach(w);
}

/**
 * The screen height over which the two strands close up and leave the lane
 * for KELLERT's centre, on a screen `h` tall.
 */
export function helixMerge(h: number): number {
  return Math.min(h * 0.42, 340);
}

/**
 * How open the helix is at screen height `y` when KELLERT's centre is at
 * screen height `endY`: 1 in its lane, 0 at the name.
 */
export function helixOpen(y: number, endY: number, h: number): number {
  const k = Math.min(1, Math.max(0, (endY - y) / helixMerge(h)));
  return k * k * (3 - 2 * k);
}

/** Pixels of page between two rungs of the ladder: ten to a turn. */
export const RUNG = 32;
