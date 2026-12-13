/**
 * The thread: one line of dots that spirals down the home page from the three
 * words to the KELLERT wordmark (Kai, 2026-12-13). Its geometry lives here
 * once, so the thread itself (components/thread-canvas.tsx) and the title
 * cells that ride it into each heading (components/wordmark-canvas.tsx) are
 * on the same curve at the same moment.
 *
 * Everything is in the zone's own coordinates: `.thread-zone` in app/page.tsx,
 * y = 0 at its top. `end` is where the thread stops, the middle of the
 * wordmark.
 */

/** Radians of turn per pixel travelled down the page: one turn every 300px. */
const TURN = (Math.PI * 2) / 300;
/** Radians per second the spiral turns when nothing else moves. */
const SPIN = 0.9;

const smooth = (v: number) => {
  const c = Math.min(1, Math.max(0, v));
  return c * c * (3 - 2 * c);
};

/** How far the spiral swings either side of its centre line. */
export function threadReach(w: number): number {
  return Math.min(110, Math.max(26, w * 0.085));
}

/** -1 at the back of the last turn computed by threadX, 1 at the front. */
export let threadDepth = 0;

/**
 * Where the thread is at height `y`, at time `t` seconds, on a page `w` wide
 * with a screen `vh` tall. The centre line leaves the middle of the page,
 * swings wide across it one and a half times, and comes back to the middle
 * at `end`; the spiral round it draws tight over the last stretch, so the
 * thread runs into the wordmark as a single point.
 */
export function threadX(y: number, end: number, w: number, vh: number, t: number): number {
  const u = Math.min(1, Math.max(0, y / end));
  const centre = w / 2 + Math.sin(u * Math.PI * 3) * w * 0.26 * Math.sin(u * Math.PI);
  const angle = y * TURN - t * SPIN;
  threadDepth = Math.sin(angle);
  return centre + Math.cos(angle) * threadReach(w) * smooth((end - y) / (vh * 0.5));
}

/** The zone a node sits in and where the thread ends in it, or null off home. */
export function threadZone(node: Element): { zone: HTMLElement; end: number } | null {
  const zone = node.closest<HTMLElement>(".thread-zone");
  const mark = zone?.querySelector<HTMLElement>(".wordmark");
  if (!zone || !mark) return null;
  const z = zone.getBoundingClientRect();
  const m = mark.getBoundingClientRect();
  return { zone, end: m.top - z.top + m.height / 2 };
}
