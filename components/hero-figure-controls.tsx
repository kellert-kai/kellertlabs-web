"use client";

import { useEffect, useRef, useState } from "react";

import type { CameraFailure } from "@/lib/pose/camera";
import { readout, subscribe, telemetry, type EngineState } from "@/lib/pose/telemetry";

/**
 * The camera's entire accessible surface.
 *
 * The canvas is aria-hidden decoration, so everything a keyboard or screen
 * reader user needs is here: one button with a real name, one status region,
 * and one unmistakable way to stop.
 */
export function HeroFigureControls({
  state,
  failure,
  coach,
  onRequest,
  onStop,
  onDismissError,
}: {
  state: EngineState;
  failure: CameraFailure | null;
  coach: string | null;
  onRequest: () => void;
  onStop: () => void;
  onDismissError: () => void;
}) {
  const live = state === "live";
  const busy = state === "requesting" || state === "loading";
  const statusRef = useRef<HTMLSpanElement>(null);
  const [progress, setProgress] = useState(0);

  // Escape stops the camera from anywhere on the page. Someone who wants the
  // camera off wants it off now, not after finding a button.
  useEffect(() => {
    if (!live) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onStop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [live, onStop]);

  // The visible readout is written imperatively at 4Hz. It never goes through
  // React state, and it is never what the live region announces.
  useEffect(() => {
    const paint = () => {
      if (statusRef.current) statusRef.current.textContent = readout(telemetry);
      if (telemetry.state === "loading" && telemetry.modelBytes) {
        setProgress(Math.min(1, telemetry.modelLoaded / telemetry.modelBytes));
      }
    };
    paint();
    const timer = window.setInterval(paint, 250);
    const unsubscribe = subscribe(paint);
    return () => {
      window.clearInterval(timer);
      unsubscribe();
    };
  }, []);

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {!live ? (
          <button
            type="button"
            onClick={onRequest}
            disabled={busy}
            // The visible label is two words; the accessible name says what it
            // actually does. An icon-only camera button would be unusable.
            aria-label="Show me, mirror my movement using my camera"
            aria-pressed={false}
            className="type-ledger rounded-[2px] bg-chalk px-5 py-3 text-void transition-opacity duration-200 hover:opacity-85 disabled:opacity-50"
          >
            {state === "requesting"
              ? "Waiting on camera"
              : state === "loading"
                ? "Loading model"
                : "Show me"}
          </button>
        ) : (
          /*
            Never icon-only, and never hidden behind a hover. While the camera
            is on, the way to turn it off is the most obvious control on screen.
          */
          <button
            type="button"
            onClick={onStop}
            aria-pressed={true}
            aria-label="Stop the camera"
            className="type-ledger flex items-center gap-3 rounded-[2px] border border-live px-5 py-3 text-live transition-colors duration-200 hover:bg-live hover:text-void"
          >
            <span aria-hidden="true" className="size-2 rounded-full bg-live" />
            Camera on, stop
          </button>
        )}

        {live ? (
          <span className="type-ledger text-chalk-3">Or press Escape</span>
        ) : null}
      </div>

      {/* Real byte progress, not a spinner pretending to know. */}
      {state === "loading" ? (
        <div
          role="progressbar"
          aria-label="Loading pose model"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          className="h-px w-full max-w-[22rem] bg-line"
        >
          <div
            className="h-px bg-chalk transition-[width] duration-200 ease-out"
            style={{ width: `${Math.max(2, progress * 100)}%` }}
          />
        </div>
      ) : null}

      {/*
        The instrument, not the claim. Counted by a real PerformanceObserver
        from the moment the camera starts. A visitor can open their own network
        panel and check this number against it, which is the entire point of
        putting it on screen.
      */}
      <span
        ref={statusRef}
        className={`type-data ${live ? "text-live" : "text-chalk-3"} transition-colors duration-200`}
      />

      {/*
        Framing coaching, "step back, I cannot see your feet". It used to sit
        over the canvas, which put it inside an aria-hidden container, so the
        one message on the page that tells you how to make the thing work was
        the one message a screen reader never read out. It is not an aria-live
        region: it flips as ankle visibility crosses a threshold and would
        announce on every wobble. The status region below covers the
        transitions that matter.
      */}
      {coach ? <p className="type-ledger text-chalk-3">{coach}</p> : null}

      {failure ? (
        <div role="alert" className="max-w-[38ch] border-l border-line pl-4">
          <p className="type-label text-chalk">{failure.title}</p>
          <p className="type-body mt-2">{failure.body}</p>
          {failure.retryable ? (
            <button
              type="button"
              onClick={onDismissError}
              className="type-ledger mt-3 underline underline-offset-4 hover:text-chalk"
            >
              Try again
            </button>
          ) : null}
        </div>
      ) : null}

      <LiveRegion state={state} />
    </div>
  );
}

/**
 * Announces state TRANSITIONS only, and at most one every two seconds.
 *
 * An aria-live region wired to the per-frame readout would fire 24 times a
 * second and lock up a screen reader completely. The visible readout above is
 * deliberately not inside this region for exactly that reason.
 */
function LiveRegion({ state }: { state: EngineState }) {
  const [message, setMessage] = useState("");
  const lastAt = useRef(0);
  const pending = useRef<number | undefined>(undefined);

  useEffect(() => {
    const text: Record<EngineState, string> = {
      idle: "",
      requesting: "Waiting for camera permission.",
      loading: "Loading the pose model.",
      live: "Camera on. The figure is now mirroring your movement. Press Escape to stop.",
      error: "The camera did not start. Details are below the button.",
    };
    const next = text[state];
    if (!next) return;

    const wait = Math.max(0, 2000 - (Date.now() - lastAt.current));
    window.clearTimeout(pending.current);
    pending.current = window.setTimeout(() => {
      lastAt.current = Date.now();
      setMessage(next);
    }, wait);

    return () => window.clearTimeout(pending.current);
  }, [state]);

  return (
    <span role="status" aria-live="polite" className="sr-only">
      {message}
    </span>
  );
}
