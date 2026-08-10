/**
 * The pose engine's public readout.
 *
 * A plain module-level store, deliberately not React state. The engine mutates
 * it from inside a per-frame loop, and consumers poll it at 4Hz and write to
 * the DOM imperatively. Routing 24 updates a second through React would put a
 * re-render on the same main thread as wasm inference, which is exactly the
 * thing that destroys INP on a mid-range phone.
 *
 * The network counter is the important part. "Nothing leaves your device" is a
 * claim; a counter wired to a real PerformanceObserver is an instrument. A
 * visitor can open their own network tab and check it against this number, and
 * that is the entire point of showing it.
 */

export type EngineState = "idle" | "requesting" | "loading" | "live" | "error";

export type Telemetry = {
  state: EngineState;
  /**
   * Which backend the landmarker actually got. Null until one is created.
   *
   * On screen because the GPU to CPU fallback is silent: some drivers and every
   * virtualised GPU fail only at landmarker creation, we quietly retry on CPU,
   * and the session then costs 50 to 70 ms an inference instead of 8 to 15. A
   * page with no delegate readout makes that indistinguishable from a healthy
   * one, which is exactly the state a laggy report arrives in with nothing to
   * look at.
   */
  delegate: "gpu" | "cpu" | null;
  /**
   * Rolling mean cost of the last 30 inferences, in milliseconds. Written a few
   * times a second, never per frame: it is read by a 4Hz painter.
   */
  inferenceMs: number;
  /** Smoothed inference rate. Zero unless live. */
  fps: number;
  /** Landmarks the model emits. Constant, but it is a fact worth stating. */
  landmarks: number;
  /** Model weights actually downloaded, in bytes. Zero until fetched. */
  modelBytes: number;
  /** Bytes of the model received so far, for the loading readout. */
  modelLoaded: number;
  /**
   * Network requests observed since the camera went live. Must stay 0.
   * Counted, never assumed.
   *
   * Requests, not bytes. PerformanceResourceTiming exposes `transferSize`,
   * which is bytes RECEIVED, and has no upload figure at all, so a
   * "bytes sent" readout built on it would have been quietly false. Zero
   * requests is the stronger claim anyway: nothing can be uploaded by a
   * request that was never made.
   */
  requestsSinceLive: number;
};

export const telemetry: Telemetry = {
  state: "idle",
  delegate: null,
  inferenceMs: 0,
  fps: 0,
  landmarks: 33,
  modelBytes: 0,
  modelLoaded: 0,
  requestsSinceLive: 0,
};

type Listener = (t: Telemetry) => void;
const listeners = new Set<Listener>();

/** Notify on state transitions only. Per-frame numbers are polled, not pushed. */
export function notify() {
  for (const fn of listeners) fn(telemetry);
}

/**
 * Subscribe to state transitions. Deliberately does NOT invoke the listener on
 * subscribe: useSyncExternalStore requires a subscribe that only fires on
 * change, and an immediate call there risks a render loop. Callers that want an
 * initial value read `telemetry` directly, which is safe on the server too
 * because the module starts in the idle state.
 */
export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let observer: PerformanceObserver | null = null;

/**
 * Start counting network activity.
 *
 * Called when the camera goes LIVE, deliberately not when the engine starts
 * loading. Starting it earlier counted the model download itself, so the
 * readout showed eight requests and several megabytes and made the page look
 * like it was doing exactly the thing it promises not to.
 *
 * If this ever shows a non-zero count while live, something in the pose path is
 * phoning home and the site's central promise is broken. That is precisely why
 * the number is shown to the visitor rather than logged where only we would
 * look at it.
 */
export function startNetworkWatch() {
  if (typeof PerformanceObserver === "undefined") return;
  telemetry.requestsSinceLive = 0;
  stopNetworkWatch();
  observer = new PerformanceObserver((list) => {
    telemetry.requestsSinceLive += list.getEntries().length;
  });
  try {
    observer.observe({ type: "resource", buffered: false });
  } catch {
    observer = null;
  }
}

export function stopNetworkWatch() {
  observer?.disconnect();
  observer = null;
}

export function setState(state: EngineState) {
  telemetry.state = state;
  notify();
}

/**
 * Human-readable readout, shared by the telemetry strip and the status line.
 *
 * The live branch is the only one written as an instrument panel: uppercase,
 * middle dots, no sentence around it. That is not decoration, it is the same
 * distinction the palette makes. Every other state is the page TALKING about
 * the engine, and talk is set in sentences; the live line is the engine
 * REPORTING, and every field in it is a measured number that a reader can check
 * against their own machine.
 *
 * It leads with the delegate and the inference cost because those are the two
 * facts that explain a session that feels wrong, and both were invisible.
 */
export function readout(t: Telemetry): string {
  const mb = (n: number) => `${(n / 1_048_576).toFixed(1)} MB`;
  switch (t.state) {
    case "idle":
      return "Pose engine idle / model not loaded / camera off";
    case "requesting":
      return "Waiting on camera permission";
    case "loading":
      return t.modelBytes
        ? `Loading pose model ${mb(t.modelLoaded)} / ${mb(t.modelBytes)}`
        : "Loading pose model";
    case "live": {
      const parts: string[] = [];
      if (t.delegate) parts.push(t.delegate.toUpperCase());
      // Suppressed rather than shown as zero for the ~100ms between the loop
      // starting and the first inference that is not a warm-up frame. A readout
      // that says 0 MS is worse than one that has not got there yet.
      if (t.inferenceMs > 0) parts.push(`${Math.round(t.inferenceMs)} MS`);
      parts.push(`${t.fps.toFixed(1)} FPS`);
      parts.push(`${t.landmarks} LANDMARKS`);
      // "SINCE CAMERA ON" stays in full. The number is the site's central
      // promise made checkable, and a bare count answers neither "of what" nor
      // "since when", which is most of what makes it checkable.
      parts.push(
        `${t.requestsSinceLive} NETWORK ${
          t.requestsSinceLive === 1 ? "REQUEST" : "REQUESTS"
        } SINCE CAMERA ON`,
      );
      return parts.join(" · ");
    }
    case "error":
      return "Pose engine stopped / camera off";
  }
}
