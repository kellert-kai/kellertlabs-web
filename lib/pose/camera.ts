/**
 * Camera acquisition and its failure modes.
 *
 * Deliberately knows nothing about pose, MediaPipe, or rendering. Its whole job
 * is to turn a click into either a MediaStream or an honest explanation, and it
 * is built and tested before the engine exists so that every permission path is
 * exercised against real browser behaviour rather than mocked.
 *
 * The ordering rule that matters most lives in the caller, not here:
 * getUserMedia must be the FIRST await in the click handler. Denial then costs
 * zero bytes, and iOS Safari still recognises the user gesture. Every tutorial
 * downloads the model first, which spends 8.3MB of someone's data (weights plus
 * the wasm runtime) before asking whether they wanted this.
 */

export type CameraFailure = {
  /** Machine-readable, for telemetry and for deciding whether to re-offer. */
  kind:
    | "insecure-context"
    | "unsupported"
    | "in-app-browser"
    | "denied"
    | "no-camera"
    | "in-use"
    | "constraints"
    | "unknown";
  title: string;
  body: string;
  /** False when re-asking cannot possibly succeed in this session. */
  retryable: boolean;
};

/**
 * In-app webviews (Instagram, Facebook, TikTok, LINE) either block getUserMedia
 * outright or return a stream that never produces frames. For a studio site
 * with social traffic this can be a third of mobile visits, so it gets a real
 * message and a way out rather than a generic denial.
 */
export function isInAppBrowser(ua = navigator.userAgent): boolean {
  return /\bFBAN\b|\bFBAV\b|Instagram|\bLine\/|TikTok|musical_ly|Snapchat|Pinterest/i.test(ua);
}

/**
 * iOS asks for camera permission on every page load rather than remembering the
 * grant. Saying so up front turns "this site is broken" into "iOS does that".
 */
export function isIOS(ua = navigator.userAgent): boolean {
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS 13+ reports itself as a Mac; the touch points give it away.
    (/Macintosh/.test(ua) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1)
  );
}

/**
 * Whether the button should render at all, and why not.
 *
 * Note what is NOT here: device performance. A slow phone gets a warning, never
 * a hidden button. The person who insists on trying anyway is exactly the person
 * who screenshots the result.
 */
/**
 * Cached so it can back a useSyncExternalStore snapshot. React compares
 * snapshots by identity, so returning a fresh object each call would spin.
 */
let cached: { ok: boolean; failure?: CameraFailure } | null = null;

/** Server snapshot: assume capable, so the button renders in the HTML. */
export const CAMERA_SUPPORT_SSR = { ok: true } as const;

export function cameraSupportCached(): { ok: boolean; failure?: CameraFailure } {
  cached ??= cameraSupport();
  return cached;
}

export function cameraSupport(): { ok: boolean; failure?: CameraFailure } {
  if (typeof window === "undefined") return CAMERA_SUPPORT_SSR;

  // getUserMedia requires a secure context. localhost and 127.0.0.1 count;
  // http://192.168.x.x does NOT, which is the single most common way this looks
  // broken while testing on a phone over the LAN. `navigator.mediaDevices` is
  // undefined there, so touching `.getUserMedia` throws a TypeError rather than
  // rejecting a promise. Feature-detect, never try/catch after the fact.
  if (!window.isSecureContext) {
    return {
      ok: false,
      failure: {
        kind: "insecure-context",
        title: "This page needs a secure connection",
        body: "Browsers only allow camera access over HTTPS. Open this page at https://kellertlabs.com and it will work.",
        retryable: false,
      },
    };
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      ok: false,
      failure: {
        kind: "unsupported",
        title: "This browser cannot do it",
        body: "Your browser does not support camera access from a web page. Chrome, Safari, Edge and Firefox all do.",
        retryable: false,
      },
    };
  }

  if (isInAppBrowser()) {
    return {
      ok: false,
      failure: {
        kind: "in-app-browser",
        title: "This browser blocks the camera",
        body: "You are viewing this inside an app. Open kellertlabs.com in Safari or Chrome and the figure will mirror you.",
        retryable: false,
      },
    };
  }

  return { ok: true };
}

/**
 * A rough capability read, used to WARN rather than to block. `deviceMemory` is
 * Chromium-only and absent elsewhere, which is treated as capable rather than
 * as a failure: guessing "slow" from a missing field would gate out every
 * Safari user on a perfectly fast Mac.
 */
function looksUnderpowered(): boolean {
  const cores = navigator.hardwareConcurrency ?? 8;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return cores <= 4 || memory <= 4;
}

/** Data-saver or a slow connection: never prefetch, and say the download cost. */
function onExpensiveConnection(): boolean {
  const c = (
    navigator as Navigator & {
      connection?: { effectiveType?: string; saveData?: boolean };
    }
  ).connection;
  if (!c) return false;
  return Boolean(c.saveData) || (c.effectiveType ? !/4g/.test(c.effectiveType) : false);
}

/**
 * The two hints above, read once and cached so they can back a
 * useSyncExternalStore snapshot, exactly as cameraSupportCached does.
 *
 * They are not exported individually and must never be called during render.
 * The guard used to be `typeof navigator !== "undefined"`, which is wrong:
 * Node 21 and later define a global `navigator`, so on the Vercel builder
 * `hardwareConcurrency` returned the BUILD MACHINE'S core count. A small
 * builder prerendered "this device may struggle" into the HTML that every
 * visitor received, every real laptop disagreed with it during hydration, and
 * production threw React #418 on every page load while a local build of the
 * same commit was clean. `window` is the guard that actually distinguishes a
 * browser from Node.
 */
export type DeviceHints = { readonly underpowered: boolean; readonly expensive: boolean };

/** Server snapshot: warn about nothing, because nothing has been measured. */
export const DEVICE_HINTS_SSR: DeviceHints = { underpowered: false, expensive: false };

let hints: DeviceHints | null = null;

export function deviceHintsCached(): DeviceHints {
  if (typeof window === "undefined") return DEVICE_HINTS_SSR;
  hints ??= { underpowered: looksUnderpowered(), expensive: onExpensiveConnection() };
  return hints;
}

/**
 * 640x480 at 24fps, never HD.
 *
 * The pose model downsamples to its own input size regardless, so a 1080p
 * stream buys nothing and costs real decode time on the same thread as
 * inference. `facingMode: "user"` is a preference rather than an exact
 * constraint, so a desktop with only one camera still succeeds.
 */
export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: "user",
    width: { ideal: 640 },
    height: { ideal: 480 },
    frameRate: { ideal: 24, max: 30 },
  },
};

export async function requestCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
}

/**
 * Every failure gets a real message naming the cause and the recovery. A single
 * "camera unavailable" would be cheaper and would strand people whose camera is
 * simply already open in Zoom.
 */
export function describeError(error: unknown): CameraFailure {
  const name =
    error && typeof error === "object" && "name" in error ? String((error as Error).name) : "";

  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return {
        kind: "denied",
        title: "Camera access was not granted",
        body: isIOS()
          ? "No problem. If you dismissed the prompt by accident, reload and try again. iOS asks every time."
          : "No problem, the figure keeps moving on its own. If you changed your mind, allow camera access in your browser's address bar and press the button again.",
        // The browser does not distinguish "blocked" from "dismissed", so this
        // is never auto-retried. Re-prompting a person who just said no is the
        // fastest way to get blocked permanently at the browser level.
        retryable: true,
      };

    case "NotFoundError":
    case "DevicesNotFoundError":
      return {
        kind: "no-camera",
        title: "No camera found",
        body: "This device does not seem to have a camera available.",
        retryable: false,
      };

    case "NotReadableError":
    case "TrackStartError":
      return {
        kind: "in-use",
        title: "The camera is busy",
        body: "Another app is using it. Close Zoom, Meet, Photo Booth or whatever else has the camera open, then try again.",
        retryable: true,
      };

    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return {
        kind: "constraints",
        title: "This camera could not be configured",
        body: "The camera exists but would not start at a usable size.",
        retryable: true,
      };

    default:
      return {
        kind: "unknown",
        title: "The camera did not start",
        body: "Something went wrong getting the video stream. The figure keeps moving on its own.",
        retryable: true,
      };
  }
}

/**
 * Stopping means stopping the TRACKS. Pausing the video element or dropping the
 * srcObject leaves the OS camera indicator on, which correctly reads to the
 * visitor as "this site is still watching me".
 */
export function stopStream(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((track) => track.stop());
}
