"use client";

import { useEffect, useRef, useState } from "react";

import { SEGMENTS, createAutonomousPlayer, type SegmentName } from "@/lib/pose/autonomous";
import { createRenderer, type OverlayApi } from "@/lib/pose/renderer";
import { createFrame, type Frame } from "@/lib/pose/skeleton";

import {
  VIGNETTE_BOX,
  VIGNETTE_BUTTON_OFF,
  VIGNETTE_BUTTON_ON,
  VIGNETTE_FOOT,
  VIGNETTE_READOUT,
} from "./layout";
import { add, type Tick } from "./ticker";

/**
 * Everything four vignettes have in common: a canvas, a renderer, one scratch
 * Frame, a subscription to the shared ticker, and the accessibility furniture.
 *
 * What a vignette supplies is one function, `drive`, called once per frame. It
 * decides what to sample and what to draw over it. That is the whole contract,
 * and it is deliberately small: the interesting part of each vignette is its
 * argument, not its plumbing, and plumbing repeated four times is plumbing that
 * drifts four ways.
 *
 * Three rules baked in here rather than left to each vignette:
 *
 *   1. ZERO React state per frame. The readout is written to a text node on a
 *      250 ms interval, the pose-telemetry.tsx pattern. A setState per frame
 *      would put a re-render on the same thread as the render loop, and on the
 *      same thread as wasm inference the moment the camera starts.
 *   2. The canvas is decoration. It is aria-hidden, every number it draws is
 *      duplicated as real selectable DOM text in the readout, and any stateful
 *      interaction is a real <button aria-pressed> beside it rather than a
 *      hover a keyboard cannot reach.
 *   3. Chalk only. Mode is always "idle". `--color-live` means something is
 *      being measured on your body right now, and an autonomous figure is a
 *      claim, not a measurement.
 */

/** Seconds for the bone-by-bone entrance, once, when the figure first appears. */
const INTRO_SECONDS = 1.2;

/**
 * Time constant for the play weight. ~95% of the way in 300 ms, so leaving a
 * hover decelerates the movement to a stop rather than freezing it mid rep.
 */
const PLAY_TAU = 0.1;

export type VignetteControl = {
  /**
   * The button's name, and its visible text. Keep it constant across states:
   * a toggle button carries its state in aria-pressed, and renaming it on press
   * is how a screen reader ends up announcing the wrong thing.
   */
  label: string;
  /** Only when the visible text genuinely has to change. Usually leave unset. */
  pressedLabel?: string;
  onToggle?: (pressed: boolean) => void;
};

/**
 * Handed to `drive` each frame. Reused, like the Tick, so do not retain it.
 * `sampleSegment` and `sampleAt` both write into the SAME scratch Frame, so the
 * last one called in a frame is the one that gets drawn.
 */
export type DriveApi = {
  /** The named segment at `u`, wrapped into 0..1 so any value loops cleanly. */
  sampleSegment(name: SegmentName, u: number): Frame;
  /** The whole autonomous loop at absolute time `t` in seconds. */
  sampleAt(t: number): Frame;
  /** Segment starts and spans, so a vignette does not hardcode a timestamp. */
  segments: typeof SEGMENTS;
  /** Eased 0..1. 1 while the reader is driving, decaying to 0 within ~300 ms. */
  play: number;
  /**
   * Seconds accumulated at `play` times real time. A loop built on this
   * decelerates to a still pose when the reader leaves, which is the difference
   * between a movement settling and a movement being switched off.
   */
  playTime: number;
  /** Pointer position in 0..1 element space, or null when the pointer is away. */
  pointer: { x: number; y: number } | null;
  hovering: boolean;
  pressed: boolean;
  /** True where the device cannot hover. Such vignettes owe a scroll or button path. */
  coarse: boolean;
  /** Override the play target for the NEXT frame. Defaults to hovering or pressed. */
  setPlayTarget(v: number): void;
};

export type DriveResult = {
  /** What to draw. Normally the Frame returned by one of the sample calls. */
  frame: Frame;
  /** Marks, drawn in the figure's own space. See DrawOptions.overlay. */
  overlay?: (api: OverlayApi) => void;
  /** Printed into the readout slot at 4 Hz. Must be measured, never asserted. */
  readout?: string;
};

export type Drive = (tick: Tick, api: DriveApi) => DriveResult;

export function VignetteCanvas({
  drive,
  control,
  initialReadout,
  boxClassName = VIGNETTE_BOX,
}: {
  drive: Drive;
  /** Omit for a vignette with no state to toggle. */
  control?: VignetteControl;
  /** Printed before the first frame lands, so the slot is never empty. */
  initialReadout?: string;
  boxClassName?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);

  // The button's state exists twice on purpose: as React state, because it
  // changes when a person clicks and React should own that; and as a ref,
  // because the render loop reads it 120 times a second and must not close over
  // a stale render.
  const [pressed, setPressed] = useState(false);
  const pressedRef = useRef(false);

  const driveRef = useRef(drive);
  useEffect(() => {
    driveRef.current = drive;
  }, [drive]);

  const initialReadoutRef = useRef(initialReadout);

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;

    const renderer = createRenderer(canvas);
    const player = createAutonomousPlayer();
    const frame = createFrame();

    const pointer = { x: 0, y: 0 };
    let playTarget: number | null = null;

    const api: DriveApi = {
      sampleSegment: (name, u) => player.sampleSegment(name, u, frame),
      sampleAt: (t) => player.sample(t, frame),
      segments: SEGMENTS,
      play: 0,
      playTime: 0,
      pointer: null,
      hovering: false,
      pressed: false,
      coarse: false,
      setPlayTarget: (v) => {
        playTarget = v < 0 ? 0 : v > 1 ? 1 : v;
      },
    };

    /* ------------------------------------------------------------- pointer */

    // The box's geometry, cached at pointerenter. Reading it per pointermove
    // would be a forced layout on every move event, which is the cost this
    // whole module is arranged to avoid. Only `top` goes stale, and only by the
    // page's own vertical scroll, which is tracked below and subtracted back
    // out. Nothing on this page scrolls horizontally.
    let boxRect: DOMRect | null = null;
    let boxScrollY = 0;
    let clientX = 0;
    let clientY = 0;
    let havePointer = false;

    const onEnter = (e: PointerEvent) => {
      boxRect = box.getBoundingClientRect();
      boxScrollY = window.scrollY;
      clientX = e.clientX;
      clientY = e.clientY;
      havePointer = true;
      api.hovering = true;
    };
    const onMove = (e: PointerEvent) => {
      clientX = e.clientX;
      clientY = e.clientY;
      havePointer = true;
    };
    const onLeave = () => {
      havePointer = false;
      api.hovering = false;
      api.pointer = null;
    };

    box.addEventListener("pointerenter", onEnter);
    box.addEventListener("pointermove", onMove);
    box.addEventListener("pointerleave", onLeave);

    // Hover capability is read live rather than cached at mount, matching the
    // renderer's own matchMedia handling: a tablet with a keyboard case
    // attached flips this without a reload.
    const hoverMq = window.matchMedia("(hover: none)");
    api.coarse = hoverMq.matches;
    const onHoverMq = (e: MediaQueryListEvent) => {
      api.coarse = e.matches;
    };
    hoverMq.addEventListener("change", onHoverMq);

    /* --------------------------------------------------------------- frame */

    let intro = 0;
    let painted = false;
    let readout = initialReadoutRef.current ?? "";

    const onFrame = (tk: Tick) => {
      // Play weight first, so `drive` sees the value it will be drawn with.
      const target = playTarget ?? (api.hovering || pressedRef.current ? 1 : 0);
      playTarget = null;
      api.pressed = pressedRef.current;
      api.play += (target - api.play) * (1 - Math.exp(-tk.dt / PLAY_TAU));
      if (target === 0 && api.play < 0.0005) api.play = 0;
      api.playTime += tk.dt * api.play;

      if (havePointer && boxRect && boxRect.width > 0 && boxRect.height > 0) {
        const top = boxRect.top - (tk.scrollY - boxScrollY);
        pointer.x = (clientX - boxRect.left) / boxRect.width;
        pointer.y = (clientY - top) / boxRect.height;
        api.pointer = pointer;
      } else {
        api.pointer = null;
      }

      const result = driveRef.current(tk, api);
      if (result.readout !== undefined) readout = result.readout;

      if (!painted) {
        // One full-strength frame the instant this mounts, so the canvas that
        // just replaced the server-rendered twin is never an empty rectangle.
        // The intro then draws on from zero over the frames that follow, and
        // the renderer's own trail dissolves this one out underneath it, which
        // is what turns the swap into a settle rather than a flicker. Same
        // trick as the hero, for the same reason.
        painted = true;
        renderer.resize();
        renderer.draw(result.frame, {
          mode: "idle",
          intro: 1,
          dt: 0,
          overlay: result.overlay,
        });
        return;
      }

      intro = Math.min(1, intro + tk.dt / INTRO_SECONDS);
      renderer.draw(result.frame, {
        mode: "idle",
        intro,
        dt: tk.dt,
        overlay: result.overlay,
      });
    };

    const unsubscribe = add({ el: box, onFrame });

    /* ------------------------------------------------------------- readout */

    // 4 Hz. Fast enough to read as live, slow enough to actually read: at frame
    // rate a changing digit is illegible noise.
    const paintReadout = () => {
      if (readoutRef.current) readoutRef.current.textContent = readout;
    };
    paintReadout();
    const timer = window.setInterval(paintReadout, 250);

    return () => {
      window.clearInterval(timer);
      unsubscribe();
      box.removeEventListener("pointerenter", onEnter);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerleave", onLeave);
      hoverMq.removeEventListener("change", onHoverMq);
      renderer.destroy();
    };
  }, []);

  return (
    <>
      <div ref={boxRef} className={boxClassName}>
        {/*
          Decoration. A screen reader gains nothing from a described stick
          figure. Everything the figure says is repeated in the readout below,
          which is real text, and everything it can be told to do is in the
          button beside it.
        */}
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      </div>

      <div className={VIGNETTE_FOOT}>
        {control ? (
          <button
            type="button"
            aria-pressed={pressed}
            onClick={() => {
              const next = !pressedRef.current;
              pressedRef.current = next;
              setPressed(next);
              control.onToggle?.(next);
            }}
            className={pressed ? VIGNETTE_BUTTON_ON : VIGNETTE_BUTTON_OFF}
          >
            {pressed ? (control.pressedLabel ?? control.label) : control.label}
          </button>
        ) : null}

        <span ref={readoutRef} className={VIGNETTE_READOUT} />
      </div>
    </>
  );
}
