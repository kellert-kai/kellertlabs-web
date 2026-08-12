"use client";

import { useEffect, useRef } from "react";

import { add, type Tick } from "./ticker";

/**
 * Every click on the page is sampled, the way the pose model samples a
 * landmark: a small chalk crosshair at the point, and its NORMALIZED viewport
 * coordinates printed beside it in the same 0 to 1 space the 33 landmarks live
 * in. The site measures everything, including the reader.
 *
 * The number is why this is allowed to be mono. `0.412, 0.688` is not a mood,
 * it is the click divided by the viewport, and anyone can check it.
 *
 * ONE canvas for all of it, never a DOM node per click. A node per click means
 * a layout, a paint and a garbage element per click, and a rapid clicker builds
 * a pile of them; a fixed canvas costs one element for the lifetime of the page
 * and the marks are pixels.
 *
 * The canvas is `pointer-events: none` and `aria-hidden`, and the listener is
 * registered `passive`, which makes preventDefault impossible rather than
 * merely absent. Buttons, the register's disclosure folds and the outbound
 * links are untouched: this watches, it never intercepts.
 *
 * Ticker discipline: this subscribes only while a mark is alive and drops the
 * subscription when the last one expires, so a page nobody is clicking costs
 * nothing at all. That is also the doctrine, motion is caused: the loop exists
 * because the reader just clicked.
 *
 * Reduced motion is handled one level up, in page-fx-mount.tsx, by never
 * fetching this chunk. See the note there for why nothing is drawn at all
 * rather than an un-animated mark.
 */

/** Seconds a mark lives. Long enough to read twelve characters, and no longer. */
const LIFE = 0.7;

/**
 * The live mark cap, and the reason it is a ring rather than a list.
 *
 * A reader hammering the mouse can produce clicks far faster than marks expire.
 * With a growing array that is an unbounded amount of per-frame drawing driven
 * by an input nobody validates. The ring buffer makes the worst case a
 * constant: the thirteenth click reuses the slot of the first, which was the
 * oldest and therefore the faintest.
 */
const MAX_MARKS = 12;

/** Chalk on graphite, and the page's own ink for the one light surface. */
const CHALK: readonly [number, number, number] = [242, 244, 245];
const INK: readonly [number, number, number] = [8, 9, 10];

const TAU = Math.PI * 2;

/**
 * Canvas font strings cannot use CSS custom properties: Chrome silently rejects
 * `var(--font-plex-mono)` in ctx.font and leaves the context at 10px
 * sans-serif. Resolve it once through computed style and cache it, the same
 * fix and the same cache lib/pose/readings.ts carries.
 */
let monoFamily: string | null = null;
function mono(): string {
  monoFamily ??=
    getComputedStyle(document.documentElement).getPropertyValue("--font-plex-mono").trim() ||
    "ui-monospace";
  return monoFamily;
}

/**
 * Is the page under this point light enough that a chalk mark would vanish?
 *
 * The site is graphite everywhere except one object, the DARCE specimen plate,
 * which is bone. A chalk crosshair on bone is an invisible crosshair, and an
 * effect that silently does nothing on the single most important object on the
 * page is worse than no effect.
 *
 * Read from the page rather than from a list of selectors, so this keeps
 * working when something else light is added: walk up from the element under
 * the point until a background with real alpha is found and take its luma. The
 * specimen tokens are deliberately NOT imported. They live only in
 * specimen-plate.tsx, and this does not need them: it needs to know that
 * something is light, which is a measurement, not a colour.
 *
 * Both canvases are `pointer-events: none`, so elementFromPoint reads straight
 * through them to the page. Called once per click and at 5 Hz under the
 * traveller, never per frame: it forces a style resolve.
 */
export function surfaceIsLight(x: number, y: number): boolean {
  let el: Element | null = document.elementFromPoint(x, y);
  while (el) {
    const bg = getComputedStyle(el).backgroundColor;
    // Only the legacy rgb()/rgba() serialisation is parsed. A background
    // authored through color-mix() serialises as oklab() and is skipped rather
    // than guessed at, which lands on the dark default, which is the page.
    if (bg.startsWith("rgb")) {
      const n = bg.match(/[\d.]+/g);
      if (n && n.length >= 3 && (n.length < 4 || Number(n[3]) > 0.5)) {
        // Rec. 709 luma. 140 of 255 sits well clear of both the bone plate
        // (238) and every surface in the graphite ramp (the lightest, --color-
        // raised, is 25).
        return 0.2126 * +n[0] + 0.7152 * +n[1] + 0.0722 * +n[2] > 140;
      }
    }
    el = el.parentElement;
  }
  return false;
}

type Mark = {
  x: number;
  y: number;
  /** Seconds since the click. Accumulated from the ticker's dt, not a clock. */
  age: number;
  light: boolean;
  /** Built at the click, not per frame: the coordinate cannot change afterwards. */
  label: string;
};

/**
 * Label width in px, at the 11px size below, for the flip test near the right
 * edge. Assumed rather than measured: the string is always the same twelve
 * monospaced characters, `0.000, 0.000`, so measureText would return the same
 * number every frame for every mark.
 */
const LABEL_W = 82;
const LABEL_GAP = 14;

export function ClickMarks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const marks: Mark[] = Array.from({ length: MAX_MARKS }, () => ({
      x: 0,
      y: 0,
      age: LIFE,
      light: false,
      label: "",
    }));
    let head = 0;

    let cssW = 0;
    let cssH = 0;

    let unsubscribe: (() => void) | null = null;

    /* --------------------------------------------------------------- draw */

    const drawMark = (m: Mark) => {
      const u = m.age / LIFE;
      // Up fast, out slow. The mark has to be legible before it starts leaving
      // or the coordinate never gets read.
      const alpha = u < 0.12 ? u / 0.12 : (1 - (u - 0.12) / 0.88) ** 1.7;
      // The arms extend over the first ~90 ms, which is the gesture of a
      // measurement being taken rather than a sticker being placed.
      const arm = 4 + 6 * (0.55 + 0.45 * Math.min(1, m.age / 0.09));

      const c = m.light ? INK : CHALK;
      const colour = `rgb(${c[0]},${c[1]},${c[2]})`;
      // Half pixel, so a 1px hairline lands on a pixel instead of across two.
      const x = Math.round(m.x) + 0.5;
      const y = Math.round(m.y) + 0.5;

      ctx.strokeStyle = colour;
      ctx.fillStyle = colour;
      ctx.lineWidth = 1;

      // Four ticks with a gap at the centre, so the point itself is left
      // visible. A closed cross covers the very thing it is pointing at.
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.moveTo(x - arm, y);
      ctx.lineTo(x - 3, y);
      ctx.moveTo(x + 3, y);
      ctx.lineTo(x + arm, y);
      ctx.moveTo(x, y - arm);
      ctx.lineTo(x, y - 3);
      ctx.moveTo(x, y + 3);
      ctx.lineTo(x, y + arm);
      ctx.stroke();

      // The sample.
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 1.4, 0, TAU);
      ctx.fill();

      ctx.globalAlpha = alpha * 0.82;
      ctx.font = `500 11px ${mono()}, ui-monospace, monospace`;
      ctx.textBaseline = "middle";
      // Flip the label inboard near the right edge. A coordinate printed off
      // the side of the screen is a coordinate nobody can check.
      const flip = m.x + LABEL_GAP + LABEL_W > cssW;
      ctx.textAlign = flip ? "right" : "left";
      ctx.fillText(m.label, flip ? m.x - LABEL_GAP : m.x + LABEL_GAP, m.y);

      ctx.globalAlpha = 1;
    };

    const onFrame = (tk: Tick) => {
      ctx.clearRect(0, 0, cssW, cssH);
      let alive = 0;
      for (const m of marks) {
        if (m.age >= LIFE) continue;
        m.age += tk.dt;
        if (m.age >= LIFE) continue;
        alive++;
        drawMark(m);
      }
      // Nothing left to draw, so stop asking for frames. The ticker parks
      // itself the moment its last visible subscriber goes.
      if (alive === 0 && unsubscribe) {
        const stop = unsubscribe;
        unsubscribe = null;
        stop();
      }
    };

    /* -------------------------------------------------------------- input */

    const onDown = (e: PointerEvent) => {
      // The observer below has always run by the time a human can click, but a
      // synthetic event dispatched in the same task as mount has not, and a
      // divide by zero would print `Infinity, Infinity` rather than fail.
      const w = cssW || document.documentElement.clientWidth;
      const h = cssH || document.documentElement.clientHeight;

      const m = marks[head];
      head = (head + 1) % MAX_MARKS;

      m.x = e.clientX;
      m.y = e.clientY;
      m.age = 0;
      m.light = surfaceIsLight(e.clientX, e.clientY);
      // The same 0 to 1 space the landmarks are in, three decimals, which is
      // the precision a 1440px viewport actually supports (1 / 1440 = 0.0007).
      m.label = `${(e.clientX / w).toFixed(3)}, ${(e.clientY / h).toFixed(3)}`;

      if (!unsubscribe) unsubscribe = add({ el: canvas, onFrame });
    };

    // Passive, on the document, in the bubble phase. Passive makes
    // preventDefault a no-op rather than a thing a future edit could add by
    // accident, and the bubble phase means every handler on the way up has
    // already had the event.
    document.addEventListener("pointerdown", onDown, { passive: true });

    /* --------------------------------------------------------------- size */

    // The canvas is `fixed inset-0`, so observing it IS observing the viewport,
    // and the observer hands back the box without a getBoundingClientRect.
    const ro = new ResizeObserver((records) => {
      const rect = records[records.length - 1].contentRect;
      cssW = rect.width;
      cssH = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    ro.observe(canvas);

    return () => {
      document.removeEventListener("pointerdown", onDown);
      ro.disconnect();
      unsubscribe?.();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    />
  );
}
