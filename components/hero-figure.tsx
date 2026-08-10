"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { HeroFigureControls } from "@/components/hero-figure-controls";
import { PoseConsentDialog } from "@/components/pose-consent-dialog";
import { FIGURE_BOX, FIGURE_FILL } from "@/lib/hero-layout";
import { composedStillFrame, createAutonomousPlayer } from "@/lib/pose/autonomous";
import {
  CAMERA_SUPPORT_SSR,
  DEVICE_HINTS_SSR,
  cameraSupportCached,
  describeError,
  deviceHintsCached,
  requestCamera,
  stopStream,
  type CameraFailure,
} from "@/lib/pose/camera";
import type { PoseEngine, StopReason } from "@/lib/pose/engine";
import { createRenderer, type RenderMode } from "@/lib/pose/renderer";
import { createFrame, lerpFrame } from "@/lib/pose/skeleton";
import { setState, subscribe, telemetry, type EngineState } from "@/lib/pose/telemetry";

/**
 * The hero figure, and the camera.
 *
 * This component holds the ONLY React state in the whole pose feature, and it
 * changes about five times per session: idle, requesting, loading, live, error.
 * Landmarks never enter React state, a ref read during render, or a signal. The
 * renderer and the engine own the per-frame path entirely, writing straight to
 * the canvas, because a re-render per frame would sit on the same main thread
 * as wasm inference.
 *
 * The rAF loop is deliberately allowed to be throttled when the tab is hidden.
 * That is the opposite of the sibling's count-up.tsx, which uses setInterval
 * precisely because a counter must finish in a background tab. This loop does
 * not need to complete, it only needs to not drift.
 */

/** Capability never changes within a page load, so there is nothing to notify. */
const subscribeNever = () => () => {};

/** Cross-fade from the autonomous loop into the live mirror, and back. */
const BLEND_MS = 600;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * How long a fully live figure keeps redrawing after the last new detection.
 *
 * The trail's decay constant is 45ms, so by 250ms there is under half a percent
 * of the previous frame left and the next canvas would be pixel-identical to
 * this one. Past that point, with no new landmarks and nothing left to fade, a
 * draw is a full-canvas composite that changes nothing.
 */
const TRAIL_TAIL_MS = 250;

/**
 * Draw cadence cap for the autonomous figure, in seconds.
 *
 * 1/80 rather than the 1/60 it is trying to enforce, deliberately. rAF hands
 * back a dt that jitters either side of the refresh interval, so a threshold
 * set at exactly 1/60 rejects about half the frames of a genuine 60Hz display
 * and halves it to 30. A threshold comfortably below the interval it means to
 * admit lets 60Hz through untouched, folds 120Hz to 60 and 144Hz to 72. The
 * loop is authored at human speed and gains nothing from 120 draws a second,
 * and every one of them is a full-canvas composite.
 */
const MIN_DRAW_DT = 1 / 80;

export function HeroFigure({ placeholder }: { placeholder?: React.ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  /*
    Engine state lives in the telemetry store, not in a second React copy.
    It was both, and they drifted: the engine flipped the store to "live" while
    the component's own copy stayed on "loading", so the status line read live
    and the button still said "Loading model". One store, one truth.
  */
  const state = useSyncExternalStore(
    subscribe,
    () => telemetry.state,
    () => "idle" as EngineState,
  );
  const [failure, setFailure] = useState<CameraFailure | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [coach, setCoach] = useState<string | null>(null);

  /*
    Camera capability is a browser-only read, so it cannot be computed during
    SSR and must not be a setState inside an effect (React 19 flags that, and it
    is right: it renders once wrong, then corrects). useSyncExternalStore gives
    a stable server snapshot and a cached client one, so the button is present
    in the HTML and only disappears where it genuinely cannot work.
  */
  const support = useSyncExternalStore(
    subscribeNever,
    cameraSupportCached,
    () => CAMERA_SUPPORT_SSR,
  );
  const supported = support.ok;

  // Same treatment, same reason: these read the machine, so they cannot be
  // computed while rendering on a server that also happens to have a global
  // `navigator`. See DeviceHints in lib/pose/camera.ts.
  const hints = useSyncExternalStore(
    subscribeNever,
    deviceHintsCached,
    () => DEVICE_HINTS_SSR,
  );

  // Everything the render loop needs, held in refs so the loop is created once
  // and never re-created by a state change.
  const engineRef = useRef<PoseEngine | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const blendRef = useRef({ from: 0, to: 0, startedAt: 0 });
  /*
    The render effect's gate check, exposed so the camera handler can run it the
    instant the engine exists. Both things that need it happen in that one gap:
    the engine has to be told whether the hero is on screen, and under reduced
    motion the loop only starts at all once there is a live engine to drive it.
    The store's "live" transition fires from inside startEngine, one microtask
    before engineRef is assigned, so it cannot do either job on its own.
  */
  const syncRef = useRef<(() => void) | null>(null);

  const applyState = useCallback((next: EngineState) => setState(next), []);

  /* ---------------------------------------------------------------- render */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = createRenderer(canvas);
    const player = createAutonomousPlayer();
    const idleFrame = createFrame();
    const liveFrame = createFrame();
    const outFrame = createFrame();

    let raf = 0;
    let last = 0;
    let introStart = 0;
    let running = false;
    let loopTime = 0;
    let drawAcc = 0;
    let lastGeneration = -1;
    let lastGenerationAt = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!last) last = now;
      // Clamp dt so returning to a backgrounded tab does not arrive as one huge
      // step that snaps the fit transform, wipes the trail, and teleports the
      // figure through half the loop.
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      loopTime += dt;
      if (!introStart) introStart = now;

      // `blend` is 0 for pure autonomous, 1 for pure live. The figure BECOMES
      // the visitor over 600ms rather than cutting to them, which is a small
      // amount of code and most of what makes the moment feel expensive.
      const b = blendRef.current;
      const raw =
        b.startedAt === 0
          ? b.to
          : Math.min(1, (now - b.startedAt) / BLEND_MS);
      const blend = b.from + (b.to - b.from) * easeOut(raw);

      // Asked as `hasPose` rather than by calling sample(): sample() writes 132
      // floats, and at blend 0 nothing would ever read them.
      const engine = blend > 0 ? engineRef.current : null;
      const haveLive = engine !== null && engine.hasPose;

      if (engine && haveLive && blend >= 1) {
        /*
          Fully live. The autonomous rig is not touched here at all.

          It used to be solved on every tick and then thrown away, because the
          sample call sat above the branch: sixteen joint angles through the
          whole kinematic chain, 120 times a second, producing a frame that the
          very next line replaced with the camera's. Roughly 4000 dead
          allocations a second underneath the wasm, which is a GC sawtooth in
          exactly the place a GC sawtooth is most visible.
        */
        const generation = engine.generation;
        if (generation !== lastGeneration) {
          lastGeneration = generation;
          lastGenerationAt = now;
        } else if (now - lastGenerationAt > TRAIL_TAIL_MS) {
          // No new detection, and the trail has finished decaying. The next
          // canvas would be identical to this one, so do not paint it.
          return;
        }
        engine.sample(liveFrame);
        drawAcc = 0;
        renderer.draw(liveFrame, { mode: "live", intro: 1, dt });
        return;
      }

      // Idle, or crossing between the two. Capped near 60Hz, see MIN_DRAW_DT.
      // Trail decay and the fit smoothing are both time-constant based, so
      // handing them the accumulated dt makes a change of cadence invisible.
      drawAcc += dt;
      if (drawAcc < MIN_DRAW_DT) return;
      const drawDt = drawAcc;
      drawAcc = 0;

      player.sample(loopTime, idleFrame);

      if (!engine || !haveLive) {
        renderer.draw(idleFrame, {
          mode: "idle",
          intro: Math.min(1, (now - introStart) / 1400),
          dt: drawDt,
        });
        return;
      }

      engine.sample(liveFrame);
      lerpFrame(idleFrame, liveFrame, blend, outFrame);
      // Colour arrives with the movement: the site gains its only live colour
      // at the moment the visitor becomes the evidence.
      const mode: RenderMode = blend > 0.5 ? "live" : "idle";
      renderer.draw(outFrame, { mode, intro: 1, dt: drawDt });
    };

    const start = () => {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    // Paint one composed frame immediately, before any gate is consulted. The
    // lazy placeholder unmounts the moment this component mounts, so without
    // this there is a window where the hero is an empty rectangle.
    composedStillFrame(idleFrame);
    renderer.resize();
    renderer.draw(idleFrame, { mode: "idle", intro: 1, dt: 0 });

    // Gates. ALL of them must be open for the loop to run, and each is tracked
    // separately: an earlier version restarted on `visibilitychange` without
    // re-checking intersection, so returning to the tab would spin the loop
    // with the figure scrolled far off screen.
    let onScreen = false;
    let visible = !document.hidden;

    const sync = () => {
      // The engine is gated on the same two facts as the loop, and it is by far
      // the more expensive of the two. Only drawing was gated before, so a
      // visitor reading the Register was still paying for wasm inference on a
      // figure a page and a half above them.
      engineRef.current?.setVisible(onScreen && visible);

      // Read live, not captured at mount, so toggling the OS setting takes
      // effect immediately rather than at the next mount.
      //
      // Under reduced motion the single composed frame is the whole render: a
      // slowed loop is not the same thing as no motion. The one exception is
      // the visitor's own camera, which is self-initiated motion rather than
      // the unrequested kind the preference targets. That made the loop's third
      // gate, and it used to be a 500ms poll that nothing ever closed: the loop
      // started when the camera went live and then ran forever, animating the
      // autonomous figure at full rate for exactly the audience that asked for
      // no animation.
      const reduced = renderer.reducedMotion;
      const want = onScreen && visible && (!reduced || telemetry.state === "live");
      if (want) return start();

      const wasRunning = running;
      stop();
      // Stopping mid-crossfade would freeze the canvas on a half blended pose,
      // which under reduced motion is the only frame that visitor ever sees.
      if (wasRunning && reduced) {
        composedStillFrame(idleFrame);
        renderer.draw(idleFrame, { mode: "idle", intro: 1, dt: 0 });
      }
    };
    syncRef.current = sync;

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { threshold: 0.15 },
    );
    io.observe(canvas);

    const onVis = () => {
      visible = !document.hidden;
      last = 0;
      sync();
    };
    document.addEventListener("visibilitychange", onVis);

    // State transitions rather than a poll. There are about five a session, and
    // two of them (live, idle) are exactly the reduced-motion loop's edges.
    const unsubscribe = subscribe(sync);

    return () => {
      syncRef.current = null;
      stop();
      io.disconnect();
      unsubscribe();
      document.removeEventListener("visibilitychange", onVis);
      renderer.destroy();
    };
  }, []);

  /* ---------------------------------------------------------------- camera */

  const teardown = useCallback(
    (reason: StopReason = "user") => {
      engineRef.current?.stop(reason);
      engineRef.current = null;
      stopStream(streamRef.current);
      streamRef.current = null;
      setCoach(null);
      // Blend back to the autonomous loop rather than cutting.
      blendRef.current = { from: 1, to: 0, startedAt: performance.now() };
      applyState("idle");
    },
    [applyState],
  );

  const onConfirm = useCallback(async () => {
    setDialogOpen(false);
    setFailure(null);
    applyState("requesting");

    let stream: MediaStream;
    try {
      // getUserMedia is the FIRST await in this handler, deliberately. A denial
      // then costs zero bytes, and iOS Safari still recognises the click as the
      // gesture that authorised it. Loading the model first, as most tutorials
      // do, spends 8.3MB of someone's data before asking whether they wanted it.
      stream = await requestCamera();
    } catch (error) {
      setFailure(describeError(error));
      applyState("error");
      return;
    }
    streamRef.current = stream;

    const video = videoRef.current;
    if (!video) return;

    try {
      const { startEngine } = await import("@/lib/pose/engine");
      const engine = await startEngine({
        stream,
        video,
        onCoach: setCoach,
        onFirstPose: () => {
          // The cross-fade starts when a body is actually seen, not when the
          // engine finishes loading. Blending into an empty pose would show
          // the figure collapsing to the origin.
          blendRef.current = { from: 0, to: 1, startedAt: performance.now() };
        },
        onAutoStop: (reason) => {
          teardown(reason);
          setFailure(AUTO_STOP[reason] ?? null);
        },
      });
      engineRef.current = engine;
      // startEngine flips to "live" itself once the inference loop is running,
      // which happens one microtask before this assignment. Re-running the gate
      // check here is what hands the fresh engine its visibility, and what
      // starts the loop for a reduced-motion visitor.
      syncRef.current?.();
    } catch {
      stopStream(stream);
      streamRef.current = null;
      setFailure({
        kind: "unknown",
        title: "The pose engine did not start",
        body: "The model failed to load. The figure keeps moving on its own.",
        retryable: true,
      });
      applyState("error");
    }
  }, [applyState, teardown]);

  useEffect(() => () => teardown("user"), [teardown]);

  void placeholder;

  return (
    <>
      {/*
        This component emits two separate boxes into two different grid cells,
        the canvas on the right and the controls under the headline, which is
        why it places itself rather than being wrapped by the page. FIGURE_BOX
        carries the geometry and the reasoning behind it.
      */}
      <div className={FIGURE_BOX} aria-hidden="true">
        <canvas
          ref={canvasRef}
          // Decorative. A blind user gains nothing from a described stick
          // figure, and verbose alt text here would be noise. The BUTTON is the
          // accessible surface, and it carries a real name and a live status.
          aria-hidden="true"
          className={FIGURE_FILL}
        />

        {/* Never shown. Every competitor overlays a skeleton on your webcam
            feed; showing only the figure means the visitor can see their face
            is not on screen, which is a stronger privacy signal than any
            sentence. */}
        <video ref={videoRef} className="hidden" playsInline muted aria-hidden="true" />
      </div>

      {supported ? (
        <div className="relative z-30 lg:col-start-1 lg:col-span-7 lg:row-start-2">
          <HeroFigureControls
            state={state}
            failure={failure}
            coach={coach}
            onRequest={() => setDialogOpen(true)}
            onStop={() => teardown("user")}
            onDismissError={() => {
              setFailure(null);
              applyState("idle");
            }}
          />
        </div>
      ) : support.failure ? (
        <div className="relative z-30 mt-8 max-w-[38ch] border-l border-line pl-4 lg:col-start-1 lg:col-span-7 lg:row-start-2">
          <p className="type-label text-chalk">{support.failure.title}</p>
          <p className="type-body mt-2">{support.failure.body}</p>
        </div>
      ) : null}

      <PoseConsentDialog
        open={dialogOpen}
        onConfirm={onConfirm}
        onCancel={() => setDialogOpen(false)}
        // Measured over the wire on first activation: 5.05 MB of weights plus
        // 3.28 MB of wasm, so 8.3 MB, not the 9 MB this used to claim. The
        // dialog's sentence names both halves, because "of model" was only ever
        // true of the smaller one.
        modelBytesLabel="8 MB"
        expensiveConnection={hints.expensive}
        underpowered={hints.underpowered}
      />
    </>
  );
}

/** Auto-stops explain themselves. A session that just ends reads as a crash. */
const AUTO_STOP: Partial<Record<StopReason, CameraFailure>> = {
  timeout: {
    kind: "unknown",
    title: "Session ended",
    body: "The camera turns itself off after three minutes. Press the button to go again.",
    retryable: true,
  },
  idle: {
    kind: "unknown",
    title: "Nobody there",
    body: "No pose was detected for a while, so the camera turned itself off.",
    retryable: true,
  },
  hidden: {
    kind: "unknown",
    title: "Camera turned off",
    body: "You left this tab for a minute, so the camera stopped.",
    retryable: true,
  },
  offscreen: {
    kind: "unknown",
    title: "Camera turned off",
    body: "You scrolled away, so the camera turned itself off.",
    retryable: true,
  },
  "too-slow": {
    kind: "unknown",
    title: "This device cannot keep up",
    body: "Inference was too slow to be worth watching, so it stopped. It runs best on a laptop.",
    retryable: true,
  },
  "stream-ended": {
    kind: "unknown",
    title: "The camera disconnected",
    body: "The video stream ended. If you unplugged a camera or another app took it, try again.",
    retryable: true,
  },
};
