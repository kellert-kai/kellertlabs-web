/*
  THE TITLE GLASS (Kai, 2026-12-16: "Can we have it in its own glass card like
  the heading, which warps be mouse or finger dragging over it").

  Each section title sits on its own pane of glass, cut like the top bar's:
  square corners, a faint grey wash and hairline on white, and a band along
  each edge that bends the wallpaper behind it inward. On top of that, a lens
  follows the mouse or the finger across the pane and swells the wallpaper
  under it, then eases flat again when the pointer leaves.

  One displacement map drives all three colour channels the same, so there is
  no colour split: the split is what threw red, orange and blue smears off the
  footer's black letters (Kai, 2026-12-16), and it stays out here too. Both
  maps are drawn at the screen's own pixel density (up to 3x), as the top
  bar's is, so the bend stays smooth on a phone.

  The glass is the top bar's older clear lens (Kai picked "Older top bar
  glass", 2026-12-16): its 22px edge band reaching 13px in, a 1.5px blur and
  10% white, rather than a frosted pane.

  Only Chromium browsers apply an SVG filter inside backdrop-filter, so the
  lens switches on (`data-lens="on"` on the pane) only there. Safari and
  Firefox keep a plain frosted pane, without the warp. Under reduced motion the
  edges still bend but nothing follows the pointer.

  Lazy: imported only by components/wordmark-canvas.tsx, so none of this is in
  the entry bundle. The rAF loop runs only while the lens is moving or fading,
  so an idle page runs no frames.
*/

let seq = 0;
const NS = "http://www.w3.org/2000/svg";

/** The pane's edge band, and the pointer lens, in CSS pixels. */
const BAND = 22;
/** How hard the lens swells: the map's slope at its centre. Under 1, or the image folds. */
const SWELL = 0.55;

const smooth = (t: number) => t * t * (3 - 2 * t);

function mapURL(w: number, h: number, dpr: number, at: (x: number, y: number) => [number, number], scale: number) {
  const pw = Math.max(1, Math.round(w * dpr));
  const ph = Math.max(1, Math.round(h * dpr));
  const c = document.createElement("canvas");
  c.width = pw;
  c.height = ph;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(pw, ph);
  for (let py = 0; py < ph; py++) {
    for (let px = 0; px < pw; px++) {
      const [dx, dy] = at((px + 0.5) / dpr, (py + 0.5) / dpr);
      const i = (py * pw + px) * 4;
      // feDisplacementMap reads (channel - 0.5) * scale.
      img.data[i] = (dx / scale + 0.5) * 255;
      img.data[i + 1] = (dy / scale + 0.5) * 255;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c.toDataURL();
}

export type TitleGlass = {
  /** Place the pane in its host's coordinates and redraw its maps. */
  place: (x: number, y: number, w: number, h: number) => void;
  destroy: () => void;
};

export function mountTitleGlass(host: HTMLElement): TitleGlass {
  const id = `kl-title-lens-${++seq}`;
  const pane = document.createElement("div");
  pane.className = "title-glass";
  pane.setAttribute("aria-hidden", "true");
  host.prepend(pane);

  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  const chromium = !!brands?.some((b) => b.brand === "Chromium");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // The filter: a flat map, the lens map moved under the pointer and faded by
  // `a`, added to the edge map, then one bend for all channels.
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  const filter = document.createElementNS(NS, "filter");
  filter.setAttribute("id", id);
  filter.setAttribute("x", "0");
  filter.setAttribute("y", "0");
  filter.setAttribute("filterUnits", "userSpaceOnUse");
  filter.setAttribute("color-interpolation-filters", "sRGB");
  const el = (tag: string, attrs: Record<string, string>) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    filter.appendChild(n);
    return n;
  };
  el("feFlood", { "flood-color": "rgb(128,128,128)", "flood-opacity": "1", result: "flat" });
  const lensImg = el("feImage", { result: "lensRaw", preserveAspectRatio: "none" });
  el("feComposite", { in: "lensRaw", in2: "flat", operator: "over", result: "lensOn" });
  const fade = el("feColorMatrix", { in: "lensOn", type: "matrix", result: "lens" });
  const edgeImg = el("feImage", { x: "0", y: "0", result: "edge", preserveAspectRatio: "none" });
  el("feComposite", { in: "edge", in2: "lens", operator: "arithmetic", k1: "0", k2: "1", k3: "1", k4: "-0.5", result: "map" });
  const bend = el("feDisplacementMap", { in: "SourceGraphic", in2: "map", xChannelSelector: "R", yChannelSelector: "G" });
  svg.appendChild(filter);
  pane.appendChild(svg);

  let w = 0;
  let h = 0;
  let R = 0;
  let scale = 1;

  // The lens: where it is, where the pointer is, and how strong it is (0 to 1).
  let lx = 0;
  let ly = 0;
  let tx: number | null = null;
  let ty = 0;
  let a = 0;
  let raf = 0;

  const setFade = () => {
    const off = ((1 - a) * 0.5).toFixed(4);
    const k = a.toFixed(4);
    fade.setAttribute("values", `${k} 0 0 0 ${off} 0 ${k} 0 0 ${off} 0 0 1 0 0 0 0 0 1 0`);
  };
  const setLens = () => {
    lensImg.setAttribute("x", String(Math.round(lx - R)));
    lensImg.setAttribute("y", String(Math.round(ly - R)));
  };

  const place = (x: number, y: number, nw: number, nh: number) => {
    pane.style.left = `${x}px`;
    pane.style.top = `${y}px`;
    pane.style.width = `${nw}px`;
    pane.style.height = `${nh}px`;
    if (!chromium || (nw === w && nh === h)) return;
    w = nw;
    h = nh;
    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));

    const band = Math.min(BAND, h / 2);
    const reach = Math.min(13, band / 1.55);
    R = Math.round(Math.max(36, Math.min(80, h * 0.85)));
    // The lens's furthest shift is about a quarter of SWELL * R; the scale
    // must hold the larger of that and the edge's reach, twice over.
    const swell = SWELL * R * 0.27;
    scale = 2 * Math.max(reach, swell) * 1.05;

    const edge = (d: number) => (d >= band ? 0 : smooth(1 - d / band));
    const edgeURL = mapURL(w, h, dpr, (px, py) => [(edge(px) - edge(w - px)) * reach, (edge(py) - edge(h - py)) * reach], scale);
    const lensURL = mapURL(2 * R, 2 * R, dpr, (px, py) => {
      const dx = px - R;
      const dy = py - R;
      const r = Math.hypot(dx, dy) / R;
      if (r >= 1) return [0, 0];
      // Sample toward the centre, so what is under the lens swells.
      const g = SWELL * (1 - r * r) ** 2;
      return [-dx * g, -dy * g];
    }, scale);

    for (const n of [filter, edgeImg]) {
      n.setAttribute("width", String(w));
      n.setAttribute("height", String(h));
    }
    edgeImg.setAttribute("href", edgeURL);
    lensImg.setAttribute("href", lensURL);
    lensImg.setAttribute("width", String(2 * R));
    lensImg.setAttribute("height", String(2 * R));
    bend.setAttribute("scale", scale.toFixed(3));
    setFade();
    setLens();
    pane.style.setProperty("--title-lens", `url(#${id})`);
    pane.dataset.lens = "on";
  };

  const tick = () => {
    raf = 0;
    const want = tx === null ? 0 : 1;
    if (tx !== null) {
      lx += (tx - lx) * 0.35;
      ly += (ty - ly) * 0.35;
    }
    a += (want - a) * 0.18;
    if (Math.abs(want - a) < 0.01) a = want;
    setFade();
    setLens();
    const moving = tx !== null && (Math.abs(tx - lx) > 0.3 || Math.abs(ty - ly) > 0.3);
    if (moving || a !== want) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const live = () => chromium && w > 0 && !still.matches;
  const at = (x: number, y: number) => {
    if (!live()) return;
    const b = pane.getBoundingClientRect();
    const px = x - b.left;
    const py = y - b.top;
    const inside = px >= 0 && py >= 0 && px <= b.width && py <= b.height;
    if (!inside) {
      tx = null;
    } else {
      if (tx === null && a < 0.05) {
        lx = px;
        ly = py;
      }
      tx = px;
      ty = py;
    }
    wake();
  };
  const away = () => {
    if (tx === null) return;
    tx = null;
    wake();
  };

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "touch") at(e.clientX, e.clientY);
  };
  const onLeave = (e: PointerEvent) => {
    if (e.pointerType !== "touch") away();
  };
  // Passive, like the letters' own touch handling, so the page still scrolls
  // under a finger and the lens follows it while it does.
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) at(t.clientX, t.clientY);
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (!e.touches.length) away();
  };

  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerleave", onLeave);
  host.addEventListener("touchstart", onTouch, { passive: true });
  host.addEventListener("touchmove", onTouch, { passive: true });
  host.addEventListener("touchend", onTouchEnd, { passive: true });
  host.addEventListener("touchcancel", onTouchEnd, { passive: true });

  return {
    place,
    destroy: () => {
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("touchstart", onTouch);
      host.removeEventListener("touchmove", onTouch);
      host.removeEventListener("touchend", onTouchEnd);
      host.removeEventListener("touchcancel", onTouchEnd);
      pane.remove();
    },
  };
}
