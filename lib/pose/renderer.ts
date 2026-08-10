/**
 * Frame -> canvas. Contains ZERO React.
 *
 * Why canvas 2D rather than SVG or WebGL:
 *
 * SVG is the right call for the sibling's sparring scene (15 points, two
 * fighters, a keyframe timeline) because framer drives MotionValues and the
 * browser composites. At 33 landmarks on a live 24fps stream it becomes ~70 DOM
 * attribute writes plus a style recalc every frame, on the same main thread
 * already running wasm inference. It also gives you no cheap glow or trails,
 * which is most of the beauty budget here.
 *
 * WebGL is the reflexive "premium" answer and it is wrong for this page: 150KB+
 * of renderer on a page whose entire thesis is zero-bytes-until-asked, plus a
 * second rendering path to maintain, for a look that canvas 2D reaches anyway.
 *
 * Canvas 2D gives one write path shared by the autonomous and live figures,
 * free trails, free glow, and no React work per frame.
 */

import {
  BONES,
  L,
  MAJOR_JOINTS,
  N,
  dist,
  mid,
  type Bone,
  type Frame,
} from "@/lib/pose/skeleton";

/** Every landmark index except the face cluster, used in live mode. */
const ALL_JOINTS: readonly number[] = Array.from({ length: 33 }, (_, i) => i).filter(
  (i) => i > 10,
);

export type RenderMode = "idle" | "live";

/**
 * Coordinate helpers handed to an overlay, so a caller can draw in the figure's
 * space without knowing anything about the fit transform.
 */
export type OverlayApi = {
  ctx: CanvasRenderingContext2D;
  /** Landmark index to canvas pixels. */
  x(i: number): number;
  y(i: number): number;
  /** Rendered figure height in px. Every weight should be a fraction of this. */
  figH: number;
  cssW: number;
  cssH: number;
};

export type DrawOptions = {
  /** Chalk for the autonomous figure, live-teal once the camera is on. */
  mode: RenderMode;
  /** 0..1 intro draw-on. 1 = fully drawn. */
  intro: number;
  /** Seconds since the previous draw. Drives trails and fit smoothing. */
  dt: number;
  /**
   * Drawn after the figure, in the same context and the same space. The Vision
   * sequence uses this to morph the READING over one unchanged body, which is
   * the argument that section exists to make: same 33 points, four domains.
   */
  overlay?: (api: OverlayApi) => void;
};

type Palette = { line: string; mass: string; joint: string; ground: string };

const PALETTES: Record<RenderMode, Palette> = {
  // Chalk. The autonomous figure is a claim, and claims are colourless.
  idle: {
    line: "#F2F4F5",
    mass: "#F2F4F5",
    joint: "#F2F4F5",
    ground: "#212528",
  },
  // The only colour the static site ever shows. It means: something is being
  // measured, right now, on your body.
  live: {
    line: "#F2F4F5",
    mass: "#F2F4F5",
    joint: "#3EE8C8",
    ground: "#212528",
  },
};

/** Landmarks that are part of the head circle rather than the bone graph. */
const HEAD_POINTS = new Set<number>([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

/** Below this confidence a landmark is not drawn at a confident weight. */
const VIS_FLOOR = 0.5;

/** Only the N fastest joints get a glow. A glow is not free even pre-rendered. */
const MAX_GLOW_JOINTS = 6;

/**
 * The glow, pre-rendered once instead of blurred six times a frame.
 *
 * `shadowBlur` was the most expensive primitive in this file by a distance:
 * every filled arc carrying one costs the compositor an offscreen surface and a
 * real gaussian, and up to six of them landed per frame at display rate. The
 * sprite below IS that gaussian, computed on a resize and then drawn with
 * drawImage, which is a blit.
 *
 * The stops are derived rather than eyeballed, so the figure looks the same:
 * canvas defines shadowBlur as two sigma, so a blur of 3.5r is sigma = 1.75r,
 * and the blurred image of a disc of radius r is very close to a gaussian of
 * that sigma with peak alpha r^2 / (2 sigma^2) = 0.163. Each stop below is
 * exp(-d^2 / 2 sigma^2) scaled by that peak, sampled across a sprite of radius
 * 5r, which is where the tail has fallen under half a percent.
 */
const GLOW_SPRITE_SCALE = 5;
const GLOW_STOPS: ReadonlyArray<readonly [number, number]> = [
  [0, 0.163],
  [0.15, 0.149],
  [0.3, 0.113],
  [0.45, 0.071],
  [0.6, 0.037],
  [0.75, 0.016],
  [0.9, 0.006],
  [1, 0],
];

/** Palette entries are literal 6-digit hex, so this parse cannot be surprised. */
function withAlpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export type Renderer = {
  draw(frame: Frame, opts: DrawOptions): void;
  resize(): void;
  destroy(): void;
  /** True when the OS asks for reduced motion. Read live, not cached at mount. */
  get reducedMotion(): boolean;
};

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw new Error("2d context unavailable");

  let cssW = 0;
  let cssH = 0;
  let dpr = 1;

  /*
    Per-frame allocation is a bug in this file, not a style preference: the
    canvas loop runs at display rate on the same thread as wasm inference, and
    a GC pause there is a visibly dropped frame. Everything the draw needs is
    allocated once, here.
  */
  // Scratch for mid(), which writes into a caller-owned tuple precisely so the
  // caller can own one. Three call sites were handing it a fresh `[0, 0]`.
  const midA: [number, number] = [0, 0];
  const midB: [number, number] = [0, 0];
  // Fixed-size selection buffer for the glow cut, holding the largest few
  // velocities in descending order. The previous line copied all 33 into a new
  // array and sorted it, to read ONE element off the result.
  const topVel = new Float32Array(MAX_GLOW_JOINTS + 1);
  const TOP_LAST = MAX_GLOW_JOINTS;

  // Ground gradient, cached. Its endpoints are the pelvis, which drifts by a
  // fraction of a pixel per frame, so it was a fresh CanvasGradient plus four
  // colour stops every frame to draw one hairline. Rebuilt only once the span
  // has actually moved: both ends of this gradient are transparent, so a
  // pixel and a half of slack between the anchor and the line is invisible.
  let groundGrad: CanvasGradient | null = null;
  let groundGradX = 0;
  let groundGradHalf = 0;
  let groundGradColour = "";

  // The pre-rendered glow, and what it was built for.
  let glowCanvas: HTMLCanvasElement | null = null;
  let glowRadius = 0;
  let glowColour = "";

  // Smoothed fit transform. Recomputing the figure's bounding box every frame
  // and fitting it exactly would make the figure "breathe" as limbs extend, so
  // the fit is chased with a slow exponential rather than snapped.
  let fitScale = 0;
  let fitX = 0;
  let fitY = 0;
  let fitInit = false;

  // Previous positions, for velocity-driven joint emphasis. Velocity is what
  // makes the figure read as alive rather than merely animated.
  const prevX = new Float32Array(N);
  const prevY = new Float32Array(N);
  const vel = new Float32Array(N);
  let hasPrev = false;

  // The renderer lives outside React, so it listens to matchMedia itself. That
  // way toggling the OS setting takes effect live rather than at next mount.
  const mq =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  let reduced = mq?.matches ?? false;
  const onMq = (e: MediaQueryListEvent) => (reduced = e.matches);
  mq?.addEventListener?.("change", onMq);

  // The most recent draw, so a resize can repaint without a running loop. This
  // is not an optimisation, it is a correctness fix: a canvas that mounts at
  // zero size (a late-laying-out container, or a background tab) would
  // otherwise paint nothing and never recover, and a reduced-motion visitor,
  // who gets exactly one painted frame and no loop at all, would be left with a
  // blank box after any window resize.
  let lastFrame: Frame | null = null;
  let lastOpts: DrawOptions | null = null;
  // draw() calls resize() when the canvas has no size yet, and resize() replays
  // the last draw. This flag keeps that from bouncing.
  let drawing = false;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    cssW = rect.width;
    cssH = rect.height;
    if (cssW === 0 || cssH === 0) return;

    // Cap total backing pixels, so a 5K or ultrawide display does not quietly
    // ask the GPU for four times the fill rate. Lifted from the sibling's
    // interactive-grid.tsx, which learned this the expensive way.
    const budget = Math.sqrt(8_000_000 / (cssW * cssH));
    dpr = Math.max(0.67, Math.min(window.devicePixelRatio || 1, budget, 2));
    const bw = Math.round(cssW * dpr);
    const bh = Math.round(cssH * dpr);

    // Assigning canvas.width or canvas.height CLEARS the bitmap, even when the
    // value assigned is identical to the current one. So the assignment is
    // guarded, and the repaint below is tied to the assignment rather than to
    // whether the CSS box changed.
    //
    // Getting this wrong is subtle and shipped once: a ResizeObserver's initial
    // callback fires at the same size the element already had, wiped the
    // canvas, and skipped the repaint because nothing had "changed". Anything
    // with a running rAF loop repainted a frame later and looked fine; anything
    // static did not. The Vision figure, which is off screen and therefore
    // parked, was blank on every load, and so was the hero for any visitor with
    // reduced motion, who gets exactly one painted frame and no loop.
    if (bw === canvas.width && bh === canvas.height) return;

    canvas.width = bw;
    canvas.height = bh;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    fitInit = false;
    hasPrev = false; // pixel-space velocities are meaningless across a resize
    groundGrad = null; // its endpoints are about to move a long way
    glowCanvas = null; // the sprite is rendered at device pixels for crispness

    // dt 0 so the fit snaps to the new geometry rather than easing in from the
    // old one.
    if (!drawing && lastFrame && lastOpts) {
      draw(lastFrame, { ...lastOpts, dt: 0 });
    }
  }

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);

  /** Fit the frame's visible landmarks into the box, smoothed. */
  function updateFit(f: Frame, dt: number) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < N; i++) {
      if (f.vis[i] < VIS_FLOOR) continue;
      const x = f.xy[i * 2];
      const y = f.xy[i * 2 + 1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (!isFinite(minX)) return;

    // Headroom above (the head circle sits above `nose`) and below (the ground
    // line and its shadow need room, or the figure looks cropped off at the feet).
    const padTop = 0.1;
    const padBottom = 0.08;
    const w = Math.max(maxX - minX, 1e-3);
    const h = Math.max(maxY - minY, 1e-3) * (1 + padTop + padBottom);

    const margin = 0.86;
    const targetScale = Math.min((cssW * margin) / w, (cssH * margin) / h);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2 - (maxY - minY) * (padTop - padBottom) * 0.5;
    const targetX = cssW / 2 - cx * targetScale;
    const targetY = cssH / 2 - cy * targetScale;

    if (!fitInit) {
      fitScale = targetScale;
      fitX = targetX;
      fitY = targetY;
      fitInit = true;
      return;
    }
    // Time-constant based, so smoothing is frame-rate independent. ~0.55s to
    // close most of the gap: slow enough that a jab does not rescale the figure.
    const k = 1 - Math.exp(-dt / 0.55);
    fitScale += (targetScale - fitScale) * k;
    fitX += (targetX - fitX) * k;
    fitY += (targetY - fitY) * k;
  }

  const px = (f: Frame, i: number) => f.xy[i * 2] * fitScale + fitX;
  const py = (f: Frame, i: number) => f.xy[i * 2 + 1] * fitScale + fitY;

  /**
   * Depth shading. Nearer limbs are drawn thicker and brighter, which is what
   * makes a flat 2D figure read as three-dimensional for free. MediaPipe's z is
   * negative toward the camera.
   */
  function depth(f: Frame, i: number): { w: number; a: number } {
    const z = Math.max(-0.6, Math.min(0.6, f.z[i]));
    const near = 0.5 - z / 1.2; // 0 far .. 1 near
    return { w: 0.75 + near * 0.5, a: 0.55 + near * 0.45 };
  }

  function boneAlpha(f: Frame, a: number, b: number): number {
    // Fade a bone out as confidence drops rather than drawing a confident line
    // through a landmark the model cannot actually see. Drawing low-confidence
    // landmarks at full weight is exactly what produces the flailing-limb
    // artifact that makes these demos look broken.
    const v = Math.min(f.vis[a], f.vis[b]);
    if (v >= VIS_FLOOR) return 1;
    return Math.max(0, v / VIS_FLOOR) ** 2;
  }

  /**
   * The glow sprite for a given joint radius and palette, built on demand.
   *
   * Rebuilt on a 10% radius drift rather than on any change at all: jointR
   * tracks the SMOOTHED fit transform, so it moves continuously while the
   * figure does, and rebuilding on every change would only move the cost from
   * shadowBlur to createRadialGradient. A soft halo drawn a few percent off its
   * ideal size is not a thing anyone can see; a gaussian per joint per frame is.
   */
  function glowSprite(jointR: number, colour: string): HTMLCanvasElement | null {
    const wanted = jointR * GLOW_SPRITE_SCALE;
    if (glowCanvas && glowColour === colour && Math.abs(wanted - glowRadius) <= glowRadius * 0.1) {
      return glowCanvas;
    }

    const size = Math.max(2, Math.ceil(wanted * 2 * dpr));
    const sprite = document.createElement("canvas");
    sprite.width = size;
    sprite.height = size;
    const g = sprite.getContext("2d");
    if (!g) return null;

    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    for (const [stop, a] of GLOW_STOPS) grad.addColorStop(stop, withAlpha(colour, a));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);

    glowCanvas = sprite;
    glowRadius = wanted;
    glowColour = colour;
    return sprite;
  }

  function strokeBone(f: Frame, bone: Bone, width: number, alpha: number, progress: number) {
    const [a, b] = bone;
    const x1 = px(f, a);
    const y1 = py(f, a);
    let x2 = px(f, b);
    let y2 = py(f, b);
    if (progress < 1) {
      // Intro draw-on: each bone extends from its proximal joint.
      x2 = x1 + (x2 - x1) * progress;
      y2 = y1 + (y2 - y1) * progress;
    }
    ctx!.globalAlpha = alpha;
    ctx!.lineWidth = width;
    ctx!.beginPath();
    ctx!.moveTo(x1, y1);
    ctx!.lineTo(x2, y2);
    ctx!.stroke();
  }

  function draw(f: Frame, opts: DrawOptions) {
    // Remembered even when the canvas has no size yet, so the ResizeObserver
    // can replay this draw the moment the box gets real dimensions.
    lastFrame = f;
    lastOpts = opts;

    if (cssW === 0 || cssH === 0) {
      drawing = true;
      resize();
      drawing = false;
    }
    if (cssW === 0 || cssH === 0) return;

    const { mode, intro, dt } = opts;
    const pal = PALETTES[mode];

    updateFit(f, dt);

    // Trails. `destination-out` with a translucent fill erases toward
    // transparency rather than toward a background colour, so the figure keeps
    // sitting directly on the page instead of inside an implicit dark box.
    // Under reduced motion there is no ghost at all.
    if (reduced) {
      ctx!.clearRect(0, 0, cssW, cssH);
    } else {
      ctx!.globalCompositeOperation = "destination-out";
      ctx!.globalAlpha = 1;
      ctx!.fillStyle = `rgba(0,0,0,${Math.min(1, 1 - Math.exp(-dt / 0.045))})`;
      ctx!.fillRect(0, 0, cssW, cssH);
      ctx!.globalCompositeOperation = "source-over";
    }

    // Figure height in px drives every weight, so the treatment holds at any
    // canvas size without a pile of breakpoints.
    const figH = Math.max(1, dist(f, L.L_SHOULDER, L.L_ANKLE) * fitScale) || fitScale * 0.5;
    const massW = Math.max(5, figH * 0.055);
    const lineW = Math.max(1, figH * 0.0095);
    const jointR = Math.max(1.3, figH * 0.011);

    // Velocities, in px, for the glow selection below.
    if (hasPrev) {
      for (let i = 0; i < N; i++) {
        vel[i] = Math.hypot(px(f, i) - prevX[i], py(f, i) - prevY[i]);
      }
    }

    // --- Ground -------------------------------------------------------------
    // Without a ground plane the figure floats and instantly reads as a sticker.
    const groundY = Math.max(py(f, L.L_FOOT), py(f, L.R_FOOT), py(f, L.L_ANKLE), py(f, L.R_ANKLE));
    const pelvis = mid(f, L.L_HIP, L.R_HIP, midA);
    const pelvisX = pelvis[0] * fitScale + fitX;

    // A short segment centred under the figure, not a full-width rule. Drawn
    // edge to edge it reads as a divider cutting across whatever sits behind the
    // canvas, which on this page is the headline.
    const groundHalf = figH * 0.5;
    const gy = Math.round(groundY) + 0.5;
    if (
      !groundGrad ||
      groundGradColour !== pal.ground ||
      Math.abs(pelvisX - groundGradX) > 1.5 ||
      Math.abs(groundHalf - groundGradHalf) > 1.5
    ) {
      groundGrad = ctx!.createLinearGradient(pelvisX - groundHalf, 0, pelvisX + groundHalf, 0);
      groundGrad.addColorStop(0, "transparent");
      groundGrad.addColorStop(0.25, pal.ground);
      groundGrad.addColorStop(0.75, pal.ground);
      groundGrad.addColorStop(1, "transparent");
      groundGradX = pelvisX;
      groundGradHalf = groundHalf;
      groundGradColour = pal.ground;
    }
    ctx!.globalAlpha = 1;
    ctx!.strokeStyle = groundGrad;
    ctx!.lineWidth = 1;
    ctx!.beginPath();
    ctx!.moveTo(pelvisX - groundHalf, gy);
    ctx!.lineTo(pelvisX + groundHalf, gy);
    ctx!.stroke();

    ctx!.globalAlpha = 0.11;
    ctx!.fillStyle = pal.mass;
    ctx!.beginPath();
    ctx!.ellipse(pelvisX, groundY, figH * 0.22, figH * 0.018, 0, 0, Math.PI * 2);
    ctx!.fill();

    // --- Pass 1: body mass --------------------------------------------------
    // A very faint volume under the crisp line. This pairing is the single
    // detail that separates a designed figure from a debug overlay.
    //
    // The torso is a filled quad through the four trunk landmarks rather than
    // four thick strokes. Stroking it produced a hard-edged trapezoid outline
    // with a hollow middle, which read as a paper doll; one filled shape reads
    // as a body. Limbs stay strokes, where a tapering bar is the right shape.
    ctx!.lineCap = "round";
    ctx!.lineJoin = "round";
    ctx!.strokeStyle = pal.mass;
    ctx!.fillStyle = pal.mass;

    const torsoP = boneProgress(intro, 0);
    if (torsoP > 0) {
      ctx!.globalAlpha = 0.05 * torsoP;
      ctx!.beginPath();
      ctx!.moveTo(px(f, L.L_SHOULDER), py(f, L.L_SHOULDER));
      ctx!.lineTo(px(f, L.R_SHOULDER), py(f, L.R_SHOULDER));
      ctx!.lineTo(px(f, L.R_HIP), py(f, L.R_HIP));
      ctx!.lineTo(px(f, L.L_HIP), py(f, L.L_HIP));
      ctx!.closePath();
      ctx!.fill();
      // Soften the silhouette so the quad's corners do not read as a cut edge.
      ctx!.lineWidth = massW * 0.75;
      ctx!.stroke();
    }

    for (let bi = 0; bi < BONES.length; bi++) {
      const bone = BONES[bi];
      if (bone[2] !== "limb") continue; // torso is filled above, extremities carry no mass
      const p = boneProgress(intro, bi);
      if (p <= 0) continue;
      strokeBone(f, bone, massW, 0.05 * boneAlpha(f, bone[0], bone[1]), p);
    }

    // --- Pass 2: the line ---------------------------------------------------
    ctx!.strokeStyle = pal.line;
    for (let bi = 0; bi < BONES.length; bi++) {
      const bone = BONES[bi];
      const p = boneProgress(intro, bi);
      if (p <= 0) continue;
      const d = depth(f, bone[1]);
      const w = lineW * d.w * (bone[2] === "extremity" ? 0.7 : 1);
      strokeBone(f, bone, w, d.a * boneAlpha(f, bone[0], bone[1]), p);
    }

    // --- Head ---------------------------------------------------------------
    // A circle sized from ear-to-ear and tilted along the eye line. Drawing the
    // actual face landmarks at this scale reads as noise; this reads as a person.
    const headP = boneProgress(intro, BONES.length);
    if (headP > 0 && f.vis[L.NOSE] > 0.2) {
      const earSpan = dist(f, L.L_EAR, L.R_EAR) * fitScale;
      const r = Math.max(jointR * 1.6, (earSpan || figH * 0.14) * 0.72);
      const c = mid(f, L.L_EAR, L.R_EAR, midA);
      const hx = (c[0] || f.xy[L.NOSE * 2]) * fitScale + fitX;
      const hy = (c[1] || f.xy[L.NOSE * 2 + 1]) * fitScale + fitY;
      const tilt = Math.atan2(
        f.xy[L.R_EYE * 2 + 1] - f.xy[L.L_EYE * 2 + 1],
        f.xy[L.R_EYE * 2] - f.xy[L.L_EYE * 2],
      );

      // Neck, from the shoulder midpoint up to the head.
      const neck = mid(f, L.L_SHOULDER, L.R_SHOULDER, midB);
      ctx!.globalAlpha = 0.9 * headP;
      ctx!.lineWidth = lineW;
      ctx!.beginPath();
      ctx!.moveTo(neck[0] * fitScale + fitX, neck[1] * fitScale + fitY);
      ctx!.lineTo(hx, hy + r * 0.85);
      ctx!.stroke();

      ctx!.globalAlpha = 0.055 * headP;
      ctx!.fillStyle = pal.mass;
      ctx!.beginPath();
      ctx!.ellipse(hx, hy, r * 1.18, r * 1.32, tilt, 0, Math.PI * 2);
      ctx!.fill();

      ctx!.globalAlpha = headP;
      ctx!.lineWidth = lineW;
      ctx!.beginPath();
      ctx!.ellipse(hx, hy, r, r * 1.1, tilt, 0, Math.PI * 2);
      ctx!.stroke();
    }

    // --- Joints -------------------------------------------------------------
    // Glow is restricted to the fastest few joints. Velocity-driven emphasis is
    // what makes the figure feel alive; glowing all 33 looks like a Christmas
    // tree and costs real frame time.
    //
    // The cut is the (MAX_GLOW_JOINTS + 1)-th largest velocity, found by an
    // insertion pass over a seven-slot buffer. Reading the same element off a
    // full descending sort of a copied array gives the identical number and
    // costs an allocation and an O(n log n) sort every frame.
    let glowCut = Infinity;
    let sprite: HTMLCanvasElement | null = null;
    if (hasPrev && !reduced) {
      topVel.fill(0);
      for (let i = 0; i < N; i++) {
        const v = vel[i];
        if (v <= topVel[TOP_LAST]) continue;
        let j = TOP_LAST;
        while (j > 0 && topVel[j - 1] < v) {
          topVel[j] = topVel[j - 1];
          j--;
        }
        topVel[j] = v;
      }
      glowCut = Math.max(topVel[TOP_LAST], figH * 0.006);
      sprite = glowSprite(jointR, pal.joint);
    }

    // Idle draws twelve major joints; live draws all 33, which is both more
    // instrumented-looking and makes the telemetry's "33 LANDMARKS" visible.
    const joints = mode === "live" ? ALL_JOINTS : MAJOR_JOINTS;

    ctx!.fillStyle = pal.joint;
    for (const i of joints) {
      if (HEAD_POINTS.has(i)) continue;
      if (f.vis[i] < 0.2) continue;
      const p = boneProgress(intro, Math.floor((i / N) * BONES.length));
      if (p <= 0) continue;
      const d = depth(f, i);
      const alpha = d.a * (f.vis[i] >= VIS_FLOOR ? 1 : f.vis[i] / VIS_FLOOR) * p;
      const jx = px(f, i);
      const jy = py(f, i);
      ctx!.globalAlpha = alpha;
      // Halo first, then the dot on top of it, which is the order and the
      // alpha shadowBlur applied to the same two things.
      if (sprite && vel[i] >= glowCut) {
        ctx!.drawImage(sprite, jx - glowRadius, jy - glowRadius, glowRadius * 2, glowRadius * 2);
      }
      ctx!.beginPath();
      ctx!.arc(jx, jy, jointR * d.w, 0, Math.PI * 2);
      ctx!.fill();
    }
    ctx!.globalAlpha = 1;

    if (opts.overlay) {
      ctx!.save();
      opts.overlay({
        ctx: ctx!,
        x: (i) => px(f, i),
        y: (i) => py(f, i),
        figH,
        cssW,
        cssH,
      });
      ctx!.restore();
    }

    for (let i = 0; i < N; i++) {
      prevX[i] = px(f, i);
      prevY[i] = py(f, i);
    }
    hasPrev = true;
  }

  return {
    draw,
    resize,
    destroy() {
      ro?.disconnect();
      mq?.removeEventListener?.("change", onMq);
    },
    get reducedMotion() {
      return reduced;
    },
  };
}

/**
 * Intro draw-on: bones extend in sequence rather than all at once. The stagger
 * is what makes the figure look assembled rather than switched on. `intro` is
 * global 0..1; each bone gets a window inside it.
 */
function boneProgress(intro: number, index: number): number {
  if (intro >= 1) return 1;
  if (intro <= 0) return 0;
  const total = BONES.length + 1;
  const stagger = 0.55 / total;
  const start = index * stagger;
  const span = 1 - 0.55 + stagger;
  return Math.max(0, Math.min(1, (intro - start) / span));
}
