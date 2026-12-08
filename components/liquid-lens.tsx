"use client";

import { useEffect, useRef } from "react";

/**
 * The lens for the top bar's liquid glass, after Shu Ding's liquid-glass
 * (github.com/shuding/liquid-glass, MIT).
 *
 * Kai picked "Apple clear glass" from the options page on 2026-12-08, square,
 * with a stronger rim: almost no frost, a band along each edge that bends what
 * is behind it inward, and a faint colour split at the very edge, like real
 * glass. The map is drawn for the bar's exact size and redrawn when it
 * changes size. Red, green and blue are bent by slightly different amounts
 * (1, 0.9, 0.8) and screened back together, which is the colour split.
 *
 * Only Chromium browsers apply an SVG filter inside `backdrop-filter`, so the
 * lens switches on (`data-lens="on"` on the bar, which the CSS keys on) only
 * where `navigator.userAgentData` names Chromium. Safari and Firefox keep the
 * frosted fallback in `.liquid-glass`.
 */
const ID = "kl-lens";

/** feColorMatrix values that keep one channel (0 red, 1 green, 2 blue) and alpha. */
const keep = (c: number) => {
  const v = Array(20).fill(0);
  v[c * 6] = 1;
  v[18] = 1;
  return v.join(" ");
};

export function LiquidLens() {
  const svg = useRef<SVGSVGElement>(null);
  const filter = useRef<SVGFilterElement>(null);
  const image = useRef<SVGFEImageElement>(null);
  const red = useRef<SVGFEDisplacementMapElement>(null);
  const green = useRef<SVGFEDisplacementMapElement>(null);
  const blue = useRef<SVGFEDisplacementMapElement>(null);

  useEffect(() => {
    const bar = svg.current?.parentElement;
    const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
    if (!bar || !brands?.some((b) => b.brand === "Chromium")) return;

    const draw = () => {
      const w = Math.round(bar.offsetWidth);
      const h = Math.round(bar.offsetHeight);
      if (!w || !h || !filter.current || !image.current || !red.current || !green.current || !blue.current) return;

      // The band that bends, and how far it reaches inward, in CSS pixels.
      // The bend's steepest point (the smoothstep's slope, 1.5) must stay
      // under 1, or the image folds back over itself and streaks, so reach
      // stays below band / 1.5.
      const band = Math.min(22, h / 2);
      const reach = Math.min(13, band / 1.55);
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
        const dy = (edge(y + 0.5) - edge(h - y - 0.5)) * reach;
        for (let x = 0; x < w; x++) {
          const dx = (edge(x + 0.5) - edge(w - x - 0.5)) * reach;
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
      red.current.setAttribute("scale", String(2 * reach));
      green.current.setAttribute("scale", String(2 * reach * 0.9));
      blue.current.setAttribute("scale", String(2 * reach * 0.8));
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

  const bend = (ref: React.RefObject<SVGFEDisplacementMapElement | null>, result: string) => (
    <feDisplacementMap ref={ref} in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G" result={result} />
  );

  return (
    <svg ref={svg} aria-hidden="true" width="0" height="0" className="pointer-events-none absolute">
      <filter ref={filter} id={ID} x="0" y="0" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
        <feImage ref={image} x="0" y="0" result="map" preserveAspectRatio="none" />
        {bend(red, "dr")}
        <feColorMatrix in="dr" type="matrix" values={keep(0)} result="r" />
        {bend(green, "dg")}
        <feColorMatrix in="dg" type="matrix" values={keep(1)} result="g" />
        {bend(blue, "db")}
        <feColorMatrix in="db" type="matrix" values={keep(2)} result="b" />
        <feBlend in="r" in2="g" mode="screen" result="rg" />
        <feBlend in="rg" in2="b" mode="screen" />
      </filter>
    </svg>
  );
}
