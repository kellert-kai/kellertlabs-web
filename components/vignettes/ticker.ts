import { subscribe, telemetry } from "@/lib/pose/telemetry";

/**
 * One rAF loop, one IntersectionObserver and one scroll read for every vignette
 * on the page.
 *
 * A page with four canvases, each running its own loop and its own observer,
 * pays four times for work that is identical. Worse, each one would read
 * `getBoundingClientRect` inside its own frame, which is a forced layout per
 * canvas per frame: four synchronous style recalculations at 120 Hz for a
 * number that only changes when the reader scrolls. The Vision pin pays that
 * cost today because it is the only pinned thing on the page and one is
 * affordable. Four is not.
 *
 * So: geometry is measured ONCE per subscriber at registration and cached,
 * `scrollY` is read once at the top of each frame, and a dirty flag set by
 * resize re-measures every subscriber in a single read pass before anything
 * draws. One forced layout per resize, none per frame.
 *
 * The loop runs only while at least one subscriber is genuinely visible, the
 * tab is foregrounded, and the camera is not busy. That last gate is the
 * important one and is the reason this module knows about telemetry at all:
 * while the pose engine is requesting, loading or live, wasm inference owns the
 * main thread, and four canvases competing with it is exactly how the mirror
 * starts to feel laggy. The vignettes park, keeping whatever they last painted,
 * and resume when the camera stops.
 */

export type Tick = {
  /** Seconds since the loop started. Shared by every subscriber in a frame. */
  t: number;
  /** Seconds since the previous frame, clamped to 0.05 like the hero's tick. */
  dt: number;
  scrollY: number;
  vh: number;
  /**
   * This subscriber's element through the viewport, 0 to 1. 0 the instant its
   * top edge reaches the bottom of the viewport, 1 the instant its bottom edge
   * leaves the top. Scroll-scrubbed vignettes read this and nothing else.
   */
  progress: number;
};

export type Subscriber = {
  /** The measured element. One subscriber per element. */
  el: HTMLElement;
  /**
   * Called in the frame's write phase. Every layout READ this module needs has
   * already happened, so a subscriber must not measure anything here.
   */
  onFrame(tk: Tick): void;
};

type Entry = {
  sub: Subscriber;
  /** Element top in document space. Cached, re-measured only when marked dirty. */
  docTop: number;
  height: number;
  visible: boolean;
};

/** Engine states during which the vignettes stand down completely. */
const CAMERA_BUSY = new Set(["requesting", "loading", "live"]);

/**
 * Start the loop a little before a canvas is actually on screen, so the intro
 * draw-on has begun by the time the reader can see it. 96px is about one flick
 * of a trackpad.
 */
const ROOT_MARGIN = "96px";

const entries = new Map<HTMLElement, Entry>();

let io: IntersectionObserver | null = null;
let bodyRo: ResizeObserver | null = null;
let unsubscribeTelemetry: (() => void) | null = null;

let raf = 0;
let last = 0;
let startedAt = 0;
let dirty = false;
let hidden = false;
let cameraBusy = false;

/**
 * One Tick object, reused for every subscriber in every frame. Four fresh
 * objects a frame at 120 Hz is ~480 allocations a second for nothing, and the
 * GC sawtooth from exactly this kind of per-frame garbage is one of the causes
 * the hero's render loop was just cleaned up for. Do not retain it: read what
 * you need inside onFrame and let go.
 */
const tick: Tick = { t: 0, dt: 0, scrollY: 0, vh: 0, progress: 0 };

function measure(entry: Entry, scrollY: number) {
  const rect = entry.sub.el.getBoundingClientRect();
  entry.docTop = rect.top + scrollY;
  entry.height = rect.height;
}

function progressOf(entry: Entry, scrollY: number, vh: number): number {
  const span = entry.height + vh;
  if (span <= 0) return 0;
  const p = (scrollY + vh - entry.docTop) / span;
  return p < 0 ? 0 : p > 1 ? 1 : p;
}

function frame(now: number) {
  raf = requestAnimationFrame(frame);
  if (!startedAt) startedAt = now;

  // --- Read phase. Everything that can force a layout happens here, once. ---
  const scrollY = window.scrollY;
  const vh = window.innerHeight;
  if (dirty) {
    dirty = false;
    for (const entry of entries.values()) measure(entry, scrollY);
  }

  tick.t = (now - startedAt) / 1000;
  tick.dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  tick.scrollY = scrollY;
  tick.vh = vh;
  last = now;

  // --- Write phase. Canvases only. -----------------------------------------
  for (const entry of entries.values()) {
    if (!entry.visible) continue;
    tick.progress = progressOf(entry, scrollY, vh);
    entry.sub.onFrame(tick);
  }
}

function sync() {
  let any = false;
  if (!hidden && !cameraBusy) {
    for (const entry of entries.values()) {
      if (entry.visible) {
        any = true;
        break;
      }
    }
  }

  if (any && !raf) {
    // Reset `last` so a resumed loop does not arrive as one huge dt. The clamp
    // in frame() covers it, but a parked ticker can sit for minutes and there
    // is no reason to lean on the clamp for the ordinary case.
    last = 0;
    raf = requestAnimationFrame(frame);
  } else if (!any && raf) {
    cancelAnimationFrame(raf);
    raf = 0;
  }
}

const markDirty = () => {
  dirty = true;
};

const onVisibility = () => {
  hidden = document.hidden;
  sync();
};

const onTelemetry = () => {
  const busy = CAMERA_BUSY.has(telemetry.state);
  if (busy === cameraBusy) return;
  cameraBusy = busy;
  sync();
};

function ensureGlobals() {
  if (io) return;

  io = new IntersectionObserver(
    (records) => {
      for (const record of records) {
        const entry = entries.get(record.target as HTMLElement);
        if (entry) entry.visible = record.isIntersecting;
      }
      sync();
    },
    { threshold: 0, rootMargin: ROOT_MARGIN },
  );

  hidden = document.hidden;
  document.addEventListener("visibilitychange", onVisibility);

  // Two dirty sources, and both are needed. `resize` catches the viewport
  // changing; the body observer catches the DOCUMENT changing height under a
  // stationary viewport, which is what a disclosure opening above a vignette
  // does. Miss the second and every scroll-scrubbed figure below the fold
  // silently scrubs against stale offsets.
  window.addEventListener("resize", markDirty);
  bodyRo = new ResizeObserver(markDirty);
  bodyRo.observe(document.body);

  cameraBusy = CAMERA_BUSY.has(telemetry.state);
  unsubscribeTelemetry = subscribe(onTelemetry);
}

function teardownGlobals() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  last = 0;
  startedAt = 0;
  io?.disconnect();
  io = null;
  bodyRo?.disconnect();
  bodyRo = null;
  unsubscribeTelemetry?.();
  unsubscribeTelemetry = null;
  document.removeEventListener("visibilitychange", onVisibility);
  window.removeEventListener("resize", markDirty);
}

/**
 * Register a subscriber. Returns its unsubscribe.
 *
 * One frame is delivered synchronously, before the loop is consulted, so a
 * canvas that has just replaced a server-rendered twin is never an empty
 * rectangle for the gap between mount and the first rAF. `dt` is 0 in that
 * frame, which the renderer reads as "snap, do not ease".
 */
export function add(sub: Subscriber): () => void {
  ensureGlobals();

  const entry: Entry = { sub, docTop: 0, height: 0, visible: false };
  entries.set(sub.el, entry);

  const scrollY = window.scrollY;
  measure(entry, scrollY);
  io!.observe(sub.el);

  tick.t = 0;
  tick.dt = 0;
  tick.scrollY = scrollY;
  tick.vh = window.innerHeight;
  tick.progress = progressOf(entry, scrollY, tick.vh);
  sub.onFrame(tick);

  sync();

  return () => {
    io?.unobserve(sub.el);
    entries.delete(sub.el);
    if (entries.size === 0) teardownGlobals();
    else sync();
  };
}
