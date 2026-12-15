import type { CSSProperties } from "react";
import { DotTitle } from "@/components/dot-title";
import { Reveal } from "@/components/motion";
import { PRODUCTS, SHELL } from "@/lib/site";

/**
 * Products, straight after the three words (Kai, 2026-12-09). One heading,
 * then one card per product in THAT PRODUCT'S OWN colours, each a link out
 * to the product's site (new tab).
 *
 * "Show it" (Kai, 2026-12-15, version 4 of the Products drafts): no phone
 * or browser snapshot any more. Each card explains its product's core
 * feature and then draws it, in a few hundred bytes of HTML and CSS:
 *   DARCE: "Film a round. Get the breakdown." then a round's position
 *     timeline fills in, a playhead sweeps it, the key moments drop onto it
 *     as it passes, and the "what to fix" line arrives. Plays once.
 *   Ekho: a voice wave talking, with its own line "Speak freely. Ekho keeps
 *     up." appearing word by word.
 * Every word is from darce.app and heyekho.com. The timeline is a drawing,
 * not real data. No new client JS: the start is the existing Reveal's
 * data-inview flag, and all the motion is CSS (transform and opacity only).
 */

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="square">
      <path d="M5 11 11 5M6 5h5v5" />
    </svg>
  );
}

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/* [width weight, opacity] per stretch of the round, from the draft. */
const SEGMENTS: [number, number][] = [
  [9, 0.35], [14, 0.8], [6, 0.5], [11, 1], [8, 0.45],
  [13, 0.75], [7, 0.35], [12, 0.95], [10, 0.55], [10, 0.85],
];
const MOMENTS = [0.22, 0.57, 0.83];
const TICKS = ["0:00", "1:00", "2:00", "3:00", "4:00", "5:00"];

function DarceViz() {
  return (
    <Reveal className="pviz">
      <span className="pviz-lab">Position timeline</span>
      <span className="tl">
        {SEGMENTS.map(([w, o], i) => (
          <i key={i} style={{ flexGrow: w, "--o": o, "--i": i } as Vars} />
        ))}
        <span className="tl-head" />
      </span>
      <span className="tl-ticks">
        {TICKS.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </span>
      <span className="pviz-lab tl-km-lab">Key moments</span>
      <span className="tl-km">
        {MOMENTS.map((m) => (
          <b key={m} style={{ "--m": m } as Vars} />
        ))}
      </span>
      <span className="tl-fix">
        <span className="pviz-lab">What to fix</span>
        <span className="tl-fix-p">Fixes tied to the moment they happened, each with one line on why.</span>
      </span>
    </Reveal>
  );
}

/* 34 bars, each with its own fixed speed and phase, so the wave never moves
   in step. Fixed numbers, not Math.random, so server and client agree. */
const BARS = Array.from({ length: 34 }, (_, i) => ({
  d: (0.42 + ((i * 37) % 11) * 0.06).toFixed(2),
  p: (-(((i * 53) % 17) * 0.07)).toFixed(2),
  h: (0.25 + Math.abs(Math.sin(i * 0.7) * Math.sin(i * 0.23 + 1)) * 0.75).toFixed(2),
}));
const WORDS = ["Speak", "freely.", "Ekho", "keeps", "up."];

function EkhoViz() {
  return (
    <Reveal className="pvoice">
      <span className="wave">
        {BARS.map((b, i) => (
          <i key={i} style={{ "--d": `${b.d}s`, "--p": `${b.p}s`, "--h": b.h } as Vars} />
        ))}
      </span>
      <span className="said">
        {WORDS.map((w, i) => (
          <span key={w} className={`said-w said-${i + 1}`}>
            {w === "Ekho" ? <em>{w}</em> : w}
            {i < WORDS.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </Reveal>
  );
}

export function Products() {
  const [darce, ekho] = [PRODUCTS.find((p) => p.slug === "darce")!, PRODUCTS.find((p) => p.slug === "ekho")!];
  const cards = [
    {
      p: darce,
      label: `${darce.name}. Film a round. Get the breakdown. What worked, what didn't, and the one position to drill next. ${darce.status}. Visit ${darce.host} (opens in a new tab)`,
      body: (
        <>
          <span className="product-line">
            Film a round.
            <br />
            Get the breakdown.
          </span>
          <span className="product-sub">What worked, what didn&apos;t, and the one position to drill next.</span>
          <DarceViz />
        </>
      ),
      live: true,
    },
    {
      p: ekho,
      label: `${ekho.name}. Speak freely. Ekho keeps up. ${ekho.line} ${ekho.status}. Visit ${ekho.host} (opens in a new tab)`,
      body: (
        <>
          <EkhoViz />
          <span className="product-sub">{ekho.line}</span>
        </>
      ),
      live: false,
    },
  ];

  return (
    <section id="products" className={`products ${SHELL}`} aria-labelledby="products-title">
      <DotTitle name="products" id="products-title" label="Products" />
      <ul className="products-grid">
        {cards.map(({ p, label, body, live }) => (
          <li key={p.slug}>
            <a
              href={p.href}
              target="_blank"
              rel="noopener"
              className={`product product-${p.slug}`}
              aria-label={label}
            >
              <span className="product-head">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="product-logo"
                  src={p.logo.src}
                  alt=""
                  width={p.logo.w}
                  height={p.logo.h}
                  loading="lazy"
                  decoding="async"
                />
                <span className="product-status">
                  {live ? <i className="product-live" aria-hidden="true" /> : null}
                  {p.status}
                </span>
              </span>
              <div className="product-copy">
                {body}
                <span className="product-cta">
                  {p.host}
                  <Arrow />
                </span>
              </div>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
