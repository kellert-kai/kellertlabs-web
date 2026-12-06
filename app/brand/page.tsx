import type { Metadata } from "next";

import { LogoBuild } from "@/components/logo-build";
import { LedgerRule } from "@/components/motion";
import { SHELL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Brand kit",
  description:
    "The Kellert Labs monogram, how it is built, its colours and rules, and the files to use it.",
  alternates: { canonical: "/brand" },
};

const KIT = "/brand/kellert-labs-brand-kit.zip";

const SPECS = [
  { label: "Ratio", value: "1.9 : 1", note: "190 by 100 units. Never stretch it." },
  { label: "Clear space", value: "20 units", note: "One pillar width on every side." },
  { label: "Minimum size", value: "24 px", note: "Tall. Below that, use the app icon." },
  { label: "Full stop", value: "50%", note: "Always half opacity. 100% only for one-colour print." },
];

const COLOURS = [
  { name: "Ink", hex: "#0A0A0A", swatch: "bg-[#0A0A0A]", ring: true },
  { name: "Paper", hex: "#FFFFFF", swatch: "bg-[#FFFFFF]", ring: false },
  { name: "Off white", hex: "#F5F5F5", swatch: "bg-[#F5F5F5]", ring: false },
  { name: "Full stop grey", hex: "#808080", swatch: "bg-[#808080]", ring: false },
  { name: "Muted", hex: "#666666", swatch: "bg-[#666666]", ring: false },
  { name: "Line", hex: "#E5E5E5", swatch: "bg-[#E5E5E5]", ring: false },
];

const MARKS = [
  { file: "kl-mark-dark.svg", tile: "bg-[#F5F5F5]", label: "Dark mark", use: "On light or white backgrounds" },
  { file: "kl-mark-light.svg", tile: "bg-[#0A0A0A] ring-1 ring-inset ring-white/10", label: "Light mark", use: "On dark or black backgrounds" },
  { file: "kl-mark-grey.svg", tile: "bg-[#151515] ring-1 ring-inset ring-white/10", label: "Grey mark", use: "Either, for quiet uses" },
];

const RULES = [
  "Use the files as they are. Do not recolour, stretch, outline or add effects.",
  "Keep the full stop at 50%.",
  "The wordmark KELLERT LABS is live text in Inter, set beside the mark, never an image.",
  "For logos, the name is the colour of the mark: dark for light backgrounds, light for dark ones.",
  "For app icons, the name is the colour of the tile.",
];

export default function BrandKit() {
  return (
    <main id="main" className={`page-top ${SHELL} pb-[clamp(80px,12vh,160px)]`}>
      <LedgerRule fact="Kellert Labs" />

      <h1 className="type-display-2 mt-[clamp(24px,4vh,56px)] max-w-[14ch] text-chalk">Brand kit</h1>
      <p className="type-lede mt-8 max-w-[46ch]">
        The KL monogram, how it is built, and the files to use it.
      </p>
      <a href={KIT} download className="brand-download type-label mt-8">
        Download the brand kit (ZIP)
      </a>

      <section aria-labelledby="construction" className="mt-[clamp(64px,10vh,120px)]">
        <h2 id="construction" className="type-label text-chalk">
          Construction
        </h2>
        <div className="mt-6 rounded-2xl border border-line bg-panel p-[clamp(20px,4vw,56px)]">
          <LogoBuild />
        </div>
        <dl className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {SPECS.map((s) => (
            <div key={s.label} className="border-t border-line pt-4">
              <dt className="type-label">{s.label}</dt>
              <dd className="type-title mt-2 text-chalk">{s.value}</dd>
              <dd className="type-body mt-1">{s.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="marks" className="mt-[clamp(64px,10vh,120px)]">
        <h2 id="marks" className="type-label text-chalk">
          The mark
        </h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {MARKS.map((m) => (
            <li key={m.file}>
              <div className={`grid aspect-[16/10] place-items-center rounded-2xl ${m.tile}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/logo/${m.file}`} alt={`Kellert Labs ${m.label.toLowerCase()}`} width={190} height={100} className="h-[28%] w-auto" />
              </div>
              <p className="type-subhead mt-3">{m.label}</p>
              <p className="type-body">{m.use}</p>
              <a href={`/logo/${m.file}`} download className="type-footer-link mt-2">
                <span>Download SVG</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="wordmark" className="mt-[clamp(64px,10vh,120px)]">
        <h2 id="wordmark" className="type-label text-chalk">
          Lockup
        </h2>
        <div className="mt-6 flex items-center justify-center gap-[clamp(12px,2vw,24px)] rounded-2xl bg-[#0A0A0A] p-[clamp(32px,6vw,80px)] ring-1 ring-inset ring-white/10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/kl-mark-light.svg" alt="" width={190} height={100} className="h-[clamp(28px,5vw,56px)] w-auto" />
          <span className="type-wordmark text-[clamp(1rem,2.6vw,2rem)] text-[#F5F5F5]">Kellert Labs</span>
        </div>
        <p className="type-body mt-4 max-w-[60ch]">
          The mark and the wordmark sit side by side, the wordmark in Inter at weight 600 with open
          letter spacing. Set the wordmark as text, never as part of the image.
        </p>
      </section>

      <section aria-labelledby="colour" className="mt-[clamp(64px,10vh,120px)]">
        <h2 id="colour" className="type-label text-chalk">
          Colour
        </h2>
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {COLOURS.map((c) => (
            <li key={c.hex}>
              <div className={`aspect-square rounded-2xl ${c.swatch} ${c.ring ? "ring-1 ring-inset ring-white/15" : ""}`} />
              <p className="type-subhead mt-3">{c.name}</p>
              <p className="type-ledger mt-1">{c.hex}</p>
            </li>
          ))}
        </ul>
        <p className="type-body mt-4 max-w-[60ch]">Monochrome only. Inter for text, JetBrains Mono for code.</p>
      </section>

      <section aria-labelledby="rules" className="mt-[clamp(64px,10vh,120px)]">
        <h2 id="rules" className="type-label text-chalk">
          Rules
        </h2>
        <ol className="mt-6 grid gap-4">
          {RULES.map((r, i) => (
            <li key={r} className="flex gap-4 border-t border-line pt-4">
              <span className="type-ledger w-8 shrink-0">{String(i + 1).padStart(2, "0")}</span>
              <span className="type-body text-chalk-2">{r}</span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
