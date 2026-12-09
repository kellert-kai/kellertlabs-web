import { LedgerRule } from "@/components/motion";
import { ProductsLive } from "@/components/products-live";
import { PRODUCTS, SHELL } from "@/lib/site";

/**
 * Products, straight after the three words (Kai, 2026-12-09). Two black
 * plates on the white page, each a link out to the product's own site, each
 * with a drawing of what the product does: DARCE, a fighter's pose tracked
 * in a camera frame with a scan passing down it; Ekho, a voice as a
 * waveform with echoes ringing out of it. Achromatic like the rest of the
 * site (the red strike stays the only colour). The drawings move only while a
 * plate is pointed at, or, on a touch screen, while it is on screen
 * (components/products-live.tsx); reduced motion holds them still.
 */

/** A boxer's guard, as tracked keypoints, in the 200 x 160 frame. */
const JOINTS: Record<string, [number, number]> = {
  head: [100, 30],
  neck: [100, 45],
  ls: [86, 51],
  rs: [115, 52],
  le: [78, 70],
  lw: [91, 50],
  re: [125, 72],
  rw: [112, 55],
  lh: [92, 94],
  rh: [110, 94],
  lk: [80, 120],
  rk: [124, 118],
  la: [70, 146],
  ra: [134, 145],
};
const BONES: [string, string][] = [
  ["head", "neck"],
  ["neck", "ls"],
  ["neck", "rs"],
  ["ls", "le"],
  ["le", "lw"],
  ["rs", "re"],
  ["re", "rw"],
  ["ls", "lh"],
  ["rs", "rh"],
  ["lh", "rh"],
  ["lh", "lk"],
  ["lk", "la"],
  ["rh", "rk"],
  ["rk", "ra"],
];

function DarceMotif() {
  return (
    <svg viewBox="0 0 200 160" className="motif motif-darce" aria-hidden="true">
      {/* The viewfinder: film a round. */}
      <path className="mf-frame" d="M24 22V10H40M160 10H176V22M176 138V150H160M40 150H24V138" />
      <g className="mf-bones">
        {BONES.map(([a, b]) => (
          <line key={`${a}${b}`} x1={JOINTS[a][0]} y1={JOINTS[a][1]} x2={JOINTS[b][0]} y2={JOINTS[b][1]} />
        ))}
      </g>
      <g className="mf-joints">
        {Object.entries(JOINTS).map(([k, [x, y]]) => (
          <circle
            key={k}
            cx={x}
            cy={y}
            r={k === "head" ? 6 : 2.6}
            style={{ "--d": `${Math.round(((y - 10) / 140) * 2400)}ms` } as React.CSSProperties}
          />
        ))}
      </g>
      {/* The scan: get the breakdown. */}
      <g className="mf-scan">
        <rect x={24} y={10} width={152} height={1} />
        <rect className="mf-scan-glow" x={24} y={-14} width={152} height={24} />
      </g>
    </svg>
  );
}

function EkhoMotif() {
  const bars = [0.3, 0.55, 0.85, 0.6, 1, 0.7, 0.9, 0.5, 0.35];
  return (
    <svg viewBox="0 0 200 160" className="motif motif-ekho" aria-hidden="true">
      <g className="mf-rings">
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx={100} cy={80} r={70} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </g>
      <g className="mf-bars">
        {bars.map((h, i) => (
          <rect
            key={i}
            x={100 - 4 * 9 + i * 8 + 1.5}
            y={80 - 22 * h}
            width={4}
            height={44 * h}
            rx={2}
            style={{ "--i": i } as React.CSSProperties}
          />
        ))}
      </g>
    </svg>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="square">
      <path d="M5 11 11 5M6 5h5v5" />
    </svg>
  );
}

export function Products() {
  return (
    <section id="products" className={`products ${SHELL}`} aria-labelledby="products-title">
      <LedgerRule index="Products" fact={`${PRODUCTS.length} products`} />
      <h2 id="products-title" className="type-display-3 text-chalk mt-[clamp(40px,6vh,72px)]">
        Products
      </h2>
      <p className="type-body mt-4">What the studio makes.</p>
      <ul className="products-grid mt-[clamp(40px,7vh,80px)]">
        {PRODUCTS.map((p, i) => (
          <li key={p.slug}>
            <a
              href={p.href}
              target="_blank"
              rel="noopener"
              className={`product product-${p.slug}`}
              aria-label={`${p.name}, ${p.line} Visit ${p.host} (opens in a new tab)`}
            >
              <span className="product-top">
                <span className="product-index">{String(i + 1).padStart(2, "0")}</span>
                <span className="product-status">{p.status}</span>
              </span>
              <span className="product-motif">{p.slug === "darce" ? <DarceMotif /> : <EkhoMotif />}</span>
              <span className="product-body">
                <span className={`product-name product-name-${p.slug}`}>{p.name}</span>
                <span className="product-line">{p.line}</span>
                <span className="product-sub">{p.sub}</span>
              </span>
              <span className="product-foot">
                <span>{p.host}</span>
                <span className="product-arrow">
                  <Arrow />
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <ProductsLive />
    </section>
  );
}
