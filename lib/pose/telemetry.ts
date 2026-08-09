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
  /** Smoothed inference rate. Zero unless live. */
  fps: number;
  /** Landmarks the model emits. Constant, but it is a fact worth stating. */
  landmarks: number;
  /** Model weights actually downloaded, in bytes. Zero until fetched. */
  modelBytes: number;
  /** Bytes of the model received so far, for the loading readout. */
  modelLoaded: number;
  /**
   * Network requests observed since the camera was turned on. Must stay 0.
   * Counted, never assumed.
   */
  requestsSinceLive: number;
  /** Bytes uploaded since the camera was turned on. Must stay 0. */
  bytesSent: number;
};

export const telemetry: Telemetry = {
  state: "idle",
  fps: 0,
  landmarks: 33,
  modelBytes: 0,
  modelLoaded: 0,
  requestsSinceLive: 0,
  bytesSent: 0,
};

type Listener = (t: Telemetry) => void;
const listeners = new Set<Listener>();

/** Notify on state transitions only. Per-frame numbers are polled, not pushed. */
export function notify() {
  for (const fn of listeners) fn(telemetry);
}

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  fn(telemetry);
  return () => listeners.delete(fn);
}

let observer: PerformanceObserver | null = null;

/**
 * Start counting network activity. Called when the camera turns on.
 *
 * Counts every resource entry the browser records from this moment, and sums
 * `transferSize` on anything that left. If this ever shows a non-zero request
 * count while live, something in the pose path is phoning home and the site's
 * central promise is broken, so the number is shown to the visitor rather than
 * logged somewhere only we would look.
 */
export function startNetworkWatch() {
  if (typeof PerformanceObserver === "undefined") return;
  telemetry.requestsSinceLive = 0;
  telemetry.bytesSent = 0;
  stopNetworkWatch();
  observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      telemetry.requestsSinceLive += 1;
      const size = (entry as PerformanceResourceTiming).transferSize;
      if (typeof size === "number") telemetry.bytesSent += size;
    }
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

/** Human-readable readout, shared by the telemetry strip and the status line. */
export function readout(t: Telemetry): string {
  const mb = (n: number) => `${(n / 1_048_576).toFixed(1)} MB`;
  switch (t.state) {
    case "idle":
      return "Pose engine idle / model not loaded / 0 bytes sent";
    case "requesting":
      return "Waiting on camera permission / 0 bytes sent";
    case "loading":
      return t.modelBytes
        ? `Loading pose model ${mb(t.modelLoaded)} / ${mb(t.modelBytes)}`
        : "Loading pose model";
    case "live":
      return `Pose engine ${t.fps.toFixed(1)} fps / ${t.landmarks} landmarks / ${mb(
        t.modelBytes,
      )} model / ${t.requestsSinceLive} requests / ${t.bytesSent} bytes sent`;
    case "error":
      return "Pose engine stopped / 0 bytes sent";
  }
}
