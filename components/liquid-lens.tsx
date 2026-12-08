"use client";

import { useEffect, useRef } from "react";

/**
 * The lens for the top bar's liquid glass (Kai, 2026-12-08), after Shu Ding's
 * liquid-glass (github.com/shuding/liquid-glass, MIT): an SVG displacement
 * filter whose map is drawn for the bar's exact size, so the middle of the
 * glass stays clear and a band along each edge bends what is behind it inward,
 * like the rim of a slab of glass.
 *
 * Only Chromium browsers apply an SVG filter inside `backdrop-filter`, so the
 * lens switches on (`data-lens="on"` on the bar, which the CSS keys on) only
 * where `navigator.userAgentData` names Chromium. Safari and Firefox keep the
 * plain light frost in `.liquid-glass`. The map is redrawn when the bar
 * changes size.
 */
const ID = "kl-lens";

export function LiquidLens() {
  const svg = useRef<SVGSVGElement>(null);
  const filter = useRef<SVGFilterElement>(null);
  const image = useRef<SVGFEImageElement>(null);
  const map = useRef<SVGFEDisplacementMapElement>(null);

  useEffect(() => {
    const bar = svg.current?.parentElement;
    const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
    if (!bar || !brands?.some((b) => b.brand === "Chromium")) return;

    const draw = () => {
      const w = Math.round(bar.offsetWidth);
      const h = Math.round(bar.offsetHeight);
      if (!w || !h || !filter.current || !image.current || !map.current) return;

      // The band that bends, and how far it reaches inward, in CSS pixels.
      // The bend's steepest point (the smoothstep's slope, 1.5) must stay
      // under 1, or the image folds back over itself and streaks: so reach
      // stays below band / 1.5; at 0.4 the strongest magnification is about
      // 2.5x, warped but smooth (Kai, 2026-12-08: "more warped", wide band;
      // at 0.6 small type broke into jagged streaks).
      const band = Math.min(44, h * 0.5);
      const reach = band * 0.4;
      const ease = (t: number) => t * t * (3 - 2 * t);
      const edge = (d: number) => (d >= band ? 0 : ease(1 - d / band));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const data = ctx.createImageData(w, h);
      // feDisplacementMap reads (channel - 0.5) * scale, so the map holds the
      // offset over the full range: scale = 2 * reach.
      for (let y = 0; y < h; y++) {
        const dy = (edge(y) - edge(h - 1 - y)) * reach;
        for (let x = 0; x < w; x++) {
          const dx = (edge(x) - edge(w - 1 - x)) * reach;
          const i = (y * w + x) * 4;
          data.data[i] = (dx / (2 * reach) + 0.5) * 255;
          data.data[i + 1] = (dy / (2 * reach) + 0.5) * 255;
          data.data[i + 3] = 255;
        }
      }
      ctx.putImageData(data, 0, 0);

      for (const el of [filter.current, image.current]) {
        el.setAttribute("width", String(w));
        el.setAttribute("height", String(h));
      }
      image.current.setAttribute("href", canvas.toDataURL());
      map.current.setAttribute("scale", String(2 * reach));
      bar.dataset.lens = "on";
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(bar);
    return () => {
      ro.disconnect();
      delete bar.dataset.lens;
    };
  }, []);

  return (
    <svg ref={svg} aria-hidden="true" width="0" height="0" className="pointer-events-none absolute">
      <filter
        ref={filter}
        id={ID}
        x="0"
        y="0"
        filterUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
      >
        <feImage ref={image} x="0" y="0" result="map" preserveAspectRatio="none" />
        <feDisplacementMap ref={map} in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
