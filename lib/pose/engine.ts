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
/**
 * Scrolled past the hero, tab still in front. Same minute as HIDDEN_MS: a
 * camera light that stays on while the visitor reads the Register is the same
 * broken promise as one that stays on while they read their email.
 */
const OFFSCREEN_MS = 60_000;

/** Coach hysteresis. Below to be called lost, above to be called found again. */
const VIS_LOST_BELOW = 0.45;
const VIS_FOUND_ABOVE = 0.55;

export type StopReason =
  | "user"
  | "timeout"
  | "idle"
  | "hidden"
  | "offscreen"
  | "too-slow"
  | "stream-ended";

export type PoseEngine = {
  /**
   * Writes the current pose into `out`. Returns false until the first real
   * detection lands, so the caller can keep drawing the autonomous figure.
   */
  sample(out: Frame): boolean;
  stop(reason?: StopReason): void;
  /**
   * Pause inference without touching the stream.
   *
   * The video keeps decoding, which is cheap and keeps media time monotonic;
   * what stops is the wasm call, which is the entire cost. Called from the
   * hero's IntersectionObserver, so scrolling past the figure stops paying for
   * it.
   */
  setVisible(visible: boolean): void;
  /** Detections per second, smoothed. */
  readonly fps: number;
  /** True once at least one pose has been seen. */
  readonly hasPose: boolean;
  /**
   * Bumped once per accepted detection. A render loop can compare it against
   * the value it last drew and skip a frame that provably cannot have changed.
   */
  readonly generation: number;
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
    telemetry.delegate = "gpu";
  } catch {
    // Some drivers and virtualised GPUs fail only at creation time. CPU is
    // slower but correct, and the watchdog below will notice if it is too slow.
    //
    // This fallback used to be entirely silent, which meant a 50-70ms CPU
    // session and a 10ms GPU one looked identical from the page. It is published
    // now: the readout leads with the delegate precisely so that "it feels
    // laggy" can be answered by reading the line instead of guessing.
    landmarker = await create("CPU");
    telemetry.delegate = "cpu";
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

  // What the camera ACTUALLY delivers, which is very often not what was asked
  // for: CAMERA_CONSTRAINTS requests an ideal 24fps and every Mac camera hands
  // back 30 anyway, because `ideal` is a preference and the hardware has modes.
  // The pacing below is built on this number rather than on the request.
  const streamFps = stream.getVideoTracks()[0]?.getSettings().frameRate || 30;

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
  let generation = 0;

  let fps = 0;
  let lastMediaTime = -1;
  let lastTimestampMs = -1;
  let stopped = false;

  // Watchdog. A device that cannot keep up gets told so, rather than being
  // given a 6fps slideshow and left to conclude the site is broken.
  let targetFps = 24;
  const costs: number[] = [];
  let slowSince = 0; // mean > 70ms, running toward a stop
  let fastSince = 0; // mean < 30ms while stepped down, running toward a restore
  let steppedDown = false;
  let inferenceReportedAt = 0;

  /**
   * How many camera frames to skip between inferences.
   *
   * An INTEGER divisor on real frame callbacks, deliberately, replacing a
   * wall-clock gate of `now - lastDetectAt < 1000/targetFps - 1`. That gate
   * aliased: the camera delivers 30fps, the gate asked for one detection every
   * 40.67ms, and 33.3ms is short of it, so every second frame was rejected and
   * inference collapsed to 15Hz with 33ms of jitter on top. Nothing in the
   * render path can hide a beat that arrives at 15Hz and unevenly.
   *
   * A divisor cannot alias, because it is counted in the same units the frames
   * arrive in. 30fps at a 24fps target gives divisor 1, so we simply take all
   * 30, which is better than the target rather than worse than it; a step-down
   * to 15 gives divisor 2, which is exactly 15Hz and evenly spaced.
   *
   * The rounding means the step-down is a no-op on a camera slower than 22fps,
   * where the only honest alternatives are the whole rate or half of it and
   * half is already below the target. Those sessions are covered by the stop
   * rule instead, which is the correct answer for a device that cannot manage
   * 20Hz on a stream that only offers 20.
   */
  let divisor = 1;
  const recomputeDivisor = () => {
    divisor = Math.max(1, Math.round(streamFps / targetFps));
  };
  recomputeDivisor();

  const startedAt = performance.now();
  let lastPoseAt = performance.now();
  let hiddenSince = 0;
  let visibleToUser = true;
  let offscreenSince = 0;

  // Framing coach state. The message is a string, and React is told about it
  // only when the string changes, never on every detection.
  let coachMessage: string | null = null;
  let headSeen = true;
  let feetSeen = true;

  function emitCoach(message: string | null) {
    if (message === coachMessage) return;
    coachMessage = message;
    onCoach(message);
  }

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
    generation++;
    void worldOk;

    // Framing coach. Only two messages, both actionable.
    //
    // Hysteresis, because visibility is a noisy analogue signal and a bare
    // threshold on it is a state machine with no memory. An ankle sitting near
    // 0.5, which is exactly where an ankle sits when you are standing at the
    // edge of frame, flipped the message on and off at the detection rate: up
    // to 24 React re-renders a second of the hero subtree, on the same main
    // thread as the wasm. A landmark now has to fall below 0.45 to be called
    // lost and climb past 0.55 to be called found, so the message changes when
    // the framing changes rather than when the noise does.
    const headVis = next.vis[0];
    const feetVis = Math.max(next.vis[27], next.vis[28]);
    headSeen = headSeen ? headVis >= VIS_LOST_BELOW : headVis > VIS_FOUND_ABOVE;
    feetSeen = feetSeen ? feetVis >= VIS_LOST_BELOW : feetVis > VIS_FOUND_ABOVE;
    emitCoach(
      !headSeen ? "Move into frame" : !feetSeen ? "Step back, I cannot see your feet" : null,
    );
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

    const now = performance.now();

    // Published cost, from the last 30 inferences, at most four times a second.
    // The consumer is a 4Hz painter, so writing this per frame would be 26
    // wasted writes out of every 30.
    if (now - inferenceReportedAt > 250) {
      inferenceReportedAt = now;
      const from = Math.max(0, costs.length - 30);
      let sum = 0;
      for (let i = from; i < costs.length; i++) sum += costs[i];
      telemetry.inferenceMs = sum / (costs.length - from);
    }

    /*
      Three INDEPENDENT rules, deliberately not a chain.

      They were an if / else-if / else, which had the exact backwards effect:
      a device whose mean cost was above 70ms went into the stop branch and was
      therefore the one device that never received the 15fps step-down that
      might have saved its session. Halving the ask is the cheapest thing we can
      try, so it now runs for every struggling device including the worst ones,
      and the stop timer runs alongside it rather than instead of it.

      The step-down is also a loan rather than a ratchet now. It was permanent,
      so one transient spike (a background tab compiling shaders, a thermal
      blip, another app grabbing the GPU for a second) cost the visitor half
      their frame rate for the remaining three minutes.
    */
    if (costs.length === 60) {
      let sum = 0;
      for (let i = 0; i < 60; i++) sum += costs[i];
      const mean = sum / 60;

      // 1. Hopeless. Three seconds of >70ms is not worth watching at any rate.
      if (mean > 70) {
        if (!slowSince) slowSince = now;
        if (now - slowSince > 3000) {
          stop("too-slow");
          return;
        }
      } else {
        slowSince = 0;
      }

      // 2. Struggling. Halve the ask and re-derive the divisor from it.
      if (mean > 40 && !steppedDown) {
        steppedDown = true;
        targetFps = 15;
        recomputeDivisor();
        fastSince = 0;
      }

      // 3. Recovered. Five seconds of headroom buys the frame rate back. The
      //    window still holds pre-step-down samples for its first 60 detections
      //    after the change, which is under four seconds at 15Hz, so the hold
      //    is longer than the window's own memory on purpose.
      if (steppedDown) {
        if (mean < 30) {
          if (!fastSince) fastSince = now;
          if (now - fastSince > 5000) {
            steppedDown = false;
            targetFps = 24;
            recomputeDivisor();
            fastSince = 0;
          }
        } else {
          fastSince = 0;
        }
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
  let frameTick = 0;

  /**
   * One camera frame arrived. Run inference on every `divisor`-th one.
   *
   * Counting frames rather than milliseconds is the whole fix: there is no
   * clock here to beat against the camera's, so there is nothing to alias.
   */
  const paced = (mediaTime: number) => {
    // Scrolled away. The video element keeps decoding, which is cheap and keeps
    // media time monotonic; the wasm call, which is all of the cost, does not
    // happen.
    if (!visibleToUser) return;
    if (++frameTick < divisor) return;
    frameTick = 0;
    detect(mediaTime);
  };

  if (typeof v.requestVideoFrameCallback === "function") {
    const onVideoFrame = (_now: number, meta: { mediaTime: number }) => {
      if (stopped) return;
      rvfcHandle = v.requestVideoFrameCallback!(onVideoFrame);
      paced(meta.mediaTime);
    };
    rvfcHandle = v.requestVideoFrameCallback(onVideoFrame);
  } else {
    // Firefox had no rVFC for a long time. currentTime is a coarser clock but
    // it is monotonic, which is the only hard requirement. The currentTime
    // comparison is the frame-arrival edge, so the same integer divisor applies
    // to exactly the same thing it does above: decoded camera frames.
    const onRaf = () => {
      if (stopped) return;
      rafHandle = requestAnimationFrame(onRaf);
      if (video.currentTime === lastMediaTime) return;
      lastMediaTime = video.currentTime;
      paced(video.currentTime);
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
    if (hiddenSince && now - hiddenSince > HIDDEN_MS) return stop("hidden");
    if (!stream.active) return stop("stream-ended");

    // Off screen. Everything below this point asks a question about the person
    // in front of the camera, and none of it can be answered while we are not
    // looking: inference is paused, so "no pose was found" is a statement about
    // us rather than about them. Letting the idle timer accrue here landed a
    // scroll to the Register as "Nobody there", which is both wrong and rude.
    if (!visibleToUser) {
      lastPoseAt = now;
      if (offscreenSince && now - offscreenSince > OFFSCREEN_MS) return stop("offscreen");
      return;
    }

    if (hasPose && now - lastPoseAt > IDLE_NO_POSE_MS) return stop("idle");
    // Nothing found yet: say so, rather than showing a live camera and a
    // figure that is inexplicably still moving on its own.
    if (!hasPose && now - startedAt > 2500) {
      emitCoach("Step into frame so the camera can see you");
    }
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
    // These three describe a RUNNING session. Leaving the last one's delegate
    // and cost sitting in the store would put stale numbers behind an idle
    // readout the moment anything else chose to render them.
    telemetry.inferenceMs = 0;
    telemetry.delegate = null;
    emitCoach(null);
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
    setVisible(next: boolean) {
      if (next === visibleToUser) return;
      visibleToUser = next;
      offscreenSince = next ? 0 : performance.now();
      // Coming back into view restarts the idle clock. It was paused, not
      // running, so the alternative is a session that gets stopped for being
      // idle a fraction of a second after the visitor scrolls back to it.
      if (next) lastPoseAt = performance.now();
    },
    get fps() {
      return fps;
    },
    get hasPose() {
      return hasPose;
    },
    get generation() {
      return generation;
    },
  };
}
