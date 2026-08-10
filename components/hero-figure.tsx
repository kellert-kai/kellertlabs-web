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

      player.sample(loopTime, idleFrame);

      // `blend` is 0 for pure autonomous, 1 for pure live. The figure BECOMES
      // the visitor over 600ms rather than cutting to them, which is a small
      // amount of code and most of what makes the moment feel expensive.
      const b = blendRef.current;
      const raw =
        b.startedAt === 0
          ? b.to
          : Math.min(1, (now - b.startedAt) / BLEND_MS);
      const blend = b.from + (b.to - b.from) * easeOut(raw);

      const engine = engineRef.current;
      const haveLive = blend > 0 && engine ? engine.sample(liveFrame) : false;

      if (!haveLive || blend <= 0) {
        renderer.draw(idleFrame, {
          mode: "idle",
          intro: Math.min(1, (now - introStart) / 1400),
          dt,
        });
        return;
      }

      lerpFrame(idleFrame, liveFrame, blend, outFrame);
      // Colour arrives with the movement: the site gains its only live colour
      // at the moment the visitor becomes the evidence.
      const mode: RenderMode = blend > 0.5 ? "live" : "idle";
      renderer.draw(outFrame, { mode, intro: 1, dt });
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

    // Under reduced motion that single composed frame is the whole render. A
    // slowed loop is not the same thing as no motion. The camera button stays
    // enabled: mirroring your own body is self-initiated motion, not the
    // unrequested motion the preference targets.
    if (renderer.reducedMotion) {
      const onLive = () => {
        if (telemetry.state === "live" && engineRef.current) start();
      };
      const poll = window.setInterval(onLive, 500);
      return () => {
        window.clearInterval(poll);
        stop();
        renderer.destroy();
      };
    }

    // Two independent gates. BOTH must be open for the loop to run, and each is
    // tracked separately: an earlier version restarted on `visibilitychange`
    // without re-checking intersection, so returning to the tab would spin the
    // loop with the figure scrolled far off screen.
    let onScreen = false;
    let visible = !document.hidden;
    const sync = () => (onScreen && visible ? start() : stop());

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

    return () => {
      stop();
      io.disconnect();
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
      // do, spends 9MB of someone's data before asking whether they wanted it.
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
      // startEngine flips to "live" itself once the inference loop is running.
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
        modelBytesLabel="9 MB"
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
