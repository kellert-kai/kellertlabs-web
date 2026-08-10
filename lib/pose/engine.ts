import {
  createBoneConstraint,
  createInterpolator,
  createPoseFilter,
} from "@/lib/pose/filter";
import { createFrame, mirrorFrame, N, type Frame } from "@/lib/pose/skeleton";
import { setState, startNetworkWatch, stopNetworkWatch, telemetry } from "@/lib/pose/telemetry";

/**
 * The pose engine.
 *
 * This is the ONLY module that touches MediaPipe, and it does so exclusively
 * through a dynamic import inside a function that is only ever called from a
 * click handler. Two guards enforce that: an eslint no-restricted-imports rule
 * on @mediapipe/*, and scripts/assert-no-mediapipe-in-entry.mjs, which fails
 * the build if any of it reaches the initial bundle. The site's central promise
 * is that the model costs zero bytes until asked for, and the promise is worth
 * exactly as much as the guards are.
 */

/** Version segment must match what scripts/sync-pose-assets.mjs writes. */
const ASSET_VERSION = "1.0.1";
const WASM_PATH = `/pose/${ASSET_VERSION}/wasm`;
const MODEL_PATH = `/pose/${ASSET_VERSION}/models/pose_landmarker_lite.task`;

/** Session guardrails. */
const MAX_SESSION_MS = 3 * 60_000;
const IDLE_NO_POSE_MS = 45_000;
const HIDDEN_MS = 60_000;

export type StopReason =
  | "user"
  | "timeout"
  | "idle"
  | "hidden"
  | "too-slow"
  | "stream-ended";

export type PoseEngine = {
  /**
   * Writes the current pose into `out`. Returns false until the first real
   * detection lands, so the caller can keep drawing the autonomous figure.
   */
  sample(out: Frame): boolean;
  stop(reason?: StopReason): void;
  /** Detections per second, smoothed. */
  readonly fps: number;
  /** True once at least one pose has been seen. */
  readonly hasPose: boolean;
};

export type EngineOptions = {
  stream: MediaStream;
  video: HTMLVideoElement;
  onAutoStop(reason: StopReason): void;
  onCoach(message: string | null): void;
  /** Fired once, when a body is first actually seen. Drives the cross-fade. */
  onFirstPose(): void;
};

export async function startEngine({
  stream,
  video,
  onAutoStop,
  onCoach,
  onFirstPose,
}: EngineOptions): Promise<PoseEngine> {
  setState("loading");

  // ---- 1. The wrapper. Dynamically imported, never statically. ----
  // The no-restricted-imports rule guarding @mediapipe/* only matches STATIC
  // imports, which is exactly the split we want: this line is the sanctioned
  // entry point, and any static import anywhere still fails lint.
  const vision = await import("@mediapipe/tasks-vision");
  const { FilesetResolver, PoseLandmarker } = vision;

  const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);

  // ---- 2. The model, streamed, so progress is real bytes. ----
  //
  // createFromOptions accepts either a modelAssetPath, which fetches
  // internally and reports nothing, or a modelAssetBuffer. Fetching it here
  // costs one extra line and buys a genuine percentage instead of a spinner
  // that lies for seven seconds on a 10 Mbps connection.
  const response = await fetch(MODEL_PATH);
  if (!response.ok || !response.body) {
    throw new Error(`Pose model failed to load (${response.status})`);
  }
  const declared = Number(response.headers.get("content-length") ?? 0);
  telemetry.modelBytes = declared;
  telemetry.modelLoaded = 0;

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    telemetry.modelLoaded += value.byteLength;
  }
  const total = chunks.reduce((n, c) => n + c.byteLength, 0);
  const modelAssetBuffer = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    modelAssetBuffer.set(c, offset);
    offset += c.byteLength;
  }
  telemetry.modelBytes = total;
  telemetry.modelLoaded = total;

  // ---- 3. The landmarker. GPU, falling back to CPU. ----
  const create = (delegate: "GPU" | "CPU") =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetBuffer, delegate },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputSegmentationMasks: false,
    });

  let landmarker: Awaited<ReturnType<typeof create>>;
  try {
    landmarker = await create("GPU");
  } catch {
    // Some drivers and virtualised GPUs fail only at creation time. CPU is
    // slower but correct, and the watchdog below will notice if it is too slow.
    landmarker = await create("CPU");
  }

  // ---- 4. Video ----
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  try {
    await video.play();
  } catch {
    /* Autoplay of a muted MediaStream is permitted; a rejection here is not
       fatal because requestVideoFrameCallback still fires once frames arrive. */
  }

  // ---- 5. State ----
  const filter = createPoseFilter();
  const bones = createBoneConstraint();
  const lerp = createInterpolator();

  // Two most recent detections, plus their arrival times, so the render loop
  // can interpolate between them at display rate.
  let prev = createFrame();
  let next = createFrame();
  let prevAt = 0;
  let nextAt = 0;
  let hasPose = false;

  let fps = 0;
  let lastMediaTime = -1;
  let lastTimestampMs = -1;
  let stopped = false;

  // Watchdog. A device that cannot keep up gets told so, rather than being
  // given a 6fps slideshow and left to conclude the site is broken.
  let targetFps = 24;
  const costs: number[] = [];
  let slowSince = 0;

  const startedAt = performance.now();
  let lastPoseAt = performance.now();
  let hiddenSince = 0;

  const framesToDiscard = { left: 3 };

  function handleResult(landmarks: Array<{ x: number; y: number; z: number; visibility?: number }>, worldOk: boolean) {
    const now = performance.now();

    // Rotate buffers: what was `next` becomes `prev`.
    const t = prev;
    prev = next;
    next = t;
    prevAt = nextAt;
    nextAt = now;

    for (let i = 0; i < N; i++) {
      const lm = landmarks[i];
      next.xy[i * 2] = lm.x;
      next.xy[i * 2 + 1] = lm.y;
      next.z[i] = lm.z;
      next.vis[i] = lm.visibility ?? 1;
    }

    // Mirror BEFORE filtering, so the filter's history is in the same space as
    // what it will be asked about next frame.
    mirrorFrame(next);

    const dt = prevAt ? (now - prevAt) / 1000 : 1 / targetFps;
    filter.apply(next, dt);
    bones.apply(next);

    if (!hasPose) {
      // Seed both buffers so the first interpolation has somewhere to come from.
      prev.xy.set(next.xy);
      prev.z.set(next.z);
      prev.vis.set(next.vis);
      prevAt = now - 1000 / targetFps;
      hasPose = true;
      onFirstPose();
    }

    lastPoseAt = now;
    void worldOk;

    // Framing coach. Only two messages, both actionable.
    const feetSeen = next.vis[27] > 0.5 || next.vis[28] > 0.5;
    const headSeen = next.vis[0] > 0.5;
    onCoach(!headSeen ? "Move into frame" : !feetSeen ? "Step back, I cannot see your feet" : null);
  }

  function detect(mediaTimeSeconds: number) {
    if (stopped) return;

    // detectForVideo requires strictly increasing timestamps and throws if it
    // ever goes backwards, which a paused-and-resumed stream will do.
    let ts = Math.round(mediaTimeSeconds * 1000);
    if (ts <= lastTimestampMs) ts = lastTimestampMs + 1;
    lastTimestampMs = ts;

    const t0 = performance.now();
    let result;
    try {
      result = landmarker.detectForVideo(video, ts);
    } catch {
      return;
    }
    const cost = performance.now() - t0;

    if (framesToDiscard.left > 0) {
      // The first inferences include shader compilation and are wildly slower
      // than steady state. Counting them would trip the watchdog instantly.
      framesToDiscard.left--;
      return;
    }

    costs.push(cost);
    if (costs.length > 60) costs.shift();
    if (costs.length === 60) {
      const mean = costs.reduce((a, b) => a + b, 0) / costs.length;
      if (mean > 70) {
        if (!slowSince) slowSince = performance.now();
        if (performance.now() - slowSince > 3000) {
          stop("too-slow");
          return;
        }
      } else if (mean > 40) {
        targetFps = 15;
        slowSince = 0;
      } else {
        slowSince = 0;
      }
    }

    const landmarks = result?.landmarks?.[0];
    if (landmarks && landmarks.length >= N) {
      handleResult(landmarks, Boolean(result.worldLandmarks?.[0]));
      const gap = nextAt - prevAt;
      if (gap > 0) fps = fps ? fps * 0.9 + (1000 / gap) * 0.1 : 1000 / gap;
      telemetry.fps = fps;
    }
  }

  // ---- 6. Inference loop ----
  //
  // requestVideoFrameCallback fires once per DECODED CAMERA FRAME and hands
  // over the media time detectForVideo needs. requestAnimationFrame would fire
  // at display rate, running inference on the same camera frame repeatedly on
  // a 120Hz screen and skipping frames on a slow one.
  type VideoWithRVFC = HTMLVideoElement & {
    requestVideoFrameCallback?: (
      cb: (now: number, meta: { mediaTime: number }) => void,
    ) => number;
    cancelVideoFrameCallback?: (handle: number) => void;
  };
  const v = video as VideoWithRVFC;
  let rvfcHandle = 0;
  let rafHandle = 0;
  let lastDetectAt = 0;

  const throttled = (mediaTime: number) => {
    const now = performance.now();
    if (now - lastDetectAt < 1000 / targetFps - 1) return;
    lastDetectAt = now;
    detect(mediaTime);
  };

  if (typeof v.requestVideoFrameCallback === "function") {
    const onVideoFrame = (_now: number, meta: { mediaTime: number }) => {
      if (stopped) return;
      rvfcHandle = v.requestVideoFrameCallback!(onVideoFrame);
      throttled(meta.mediaTime);
    };
    rvfcHandle = v.requestVideoFrameCallback(onVideoFrame);
  } else {
    // Firefox had no rVFC for a long time. currentTime is a coarser clock but
    // it is monotonic, which is the only hard requirement.
    const onRaf = () => {
      if (stopped) return;
      rafHandle = requestAnimationFrame(onRaf);
      if (video.currentTime === lastMediaTime) return;
      lastMediaTime = video.currentTime;
      throttled(video.currentTime);
    };
    rafHandle = requestAnimationFrame(onRaf);
  }

  // The camera is on and the loop is running, so the UI says so NOW rather
  // than waiting for a body to be found.
  //
  // Gating "live" on the first detection looked reasonable and was wrong: point
  // the camera at an empty room, or stand out of frame, or sit in the dark, and
  // the button reads "Loading model" forever with the model long since loaded.
  // Caught by driving the flow against Chrome's synthetic capture device, which
  // emits a test pattern containing no person at all.
  // Counting starts HERE, after every asset has been fetched, so the readout
  // measures the live session rather than the download that preceded it.
  startNetworkWatch();
  setState("live");

  // ---- 7. Guardrails ----
  const onVisibility = () => {
    if (document.hidden) hiddenSince = performance.now();
    else hiddenSince = 0;
  };
  document.addEventListener("visibilitychange", onVisibility);

  const watchdog = window.setInterval(() => {
    if (stopped) return;
    const now = performance.now();
    if (now - startedAt > MAX_SESSION_MS) return stop("timeout");
    if (hasPose && now - lastPoseAt > IDLE_NO_POSE_MS) return stop("idle");
    // Nothing found yet: say so, rather than showing a live camera and a
    // figure that is inexplicably still moving on its own.
    if (!hasPose && now - startedAt > 2500) {
      onCoach("Step into frame so the camera can see you");
    }
    if (hiddenSince && now - hiddenSince > HIDDEN_MS) return stop("hidden");
    if (!stream.active) return stop("stream-ended");
  }, 1000);

  function stop(reason: StopReason = "user") {
    if (stopped) return;
    stopped = true;
    window.clearInterval(watchdog);
    document.removeEventListener("visibilitychange", onVisibility);
    if (rvfcHandle && v.cancelVideoFrameCallback) v.cancelVideoFrameCallback(rvfcHandle);
    if (rafHandle) cancelAnimationFrame(rafHandle);
    try {
      landmarker.close();
    } catch {
      /* already closed */
    }
    video.srcObject = null;
    stopNetworkWatch();
    telemetry.fps = 0;
    onCoach(null);
    if (reason !== "user") onAutoStop(reason);
  }

  return {
    sample(out) {
      if (!hasPose) return false;
      const span = nextAt - prevAt;
      // Extrapolating past the newest result would overshoot on a dropped
      // frame, so the blend is clamped at 1 and simply holds.
      const t = span > 0 ? Math.min(1, (performance.now() - prevAt) / span) : 1;
      lerp.at(prev, next, t, out);
      return true;
    },
    stop,
    get fps() {
      return fps;
    },
    get hasPose() {
      return hasPose;
    },
  };
}
