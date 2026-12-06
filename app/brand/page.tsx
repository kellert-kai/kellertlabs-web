import type { Metadata } from "next";

import { LogoBuild } from "@/components/logo-build";
import { SHELL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Brand kit",
  description: "The Kellert Labs monogram, how it is built, its colours, and the files to use it.",
  alternates: { canonical: "/brand" },
};

const KIT = "/brand/kellert-labs-brand-kit.zip";

const COLOURS = [
  { name: "Ink", hex: "#0A0A0A", swatch: "bg-[#0A0A0A] ring-1 ring-inset ring-white/15" },
  { name: "Paper", hex: "#FFFFFF", swatch: "bg-[#FFFFFF]" },
  { name: "Off white", hex: "#F5F5F5", swatch: "bg-[#F5F5F5]" },
  { name: "Full stop", hex: "#808080", swatch: "bg-[#808080]" },
  { name: "Muted", hex: "#666666", swatch: "bg-[#666666]" },
  { name: "Line", hex: "#E5E5E5", swatch: "bg-[#E5E5E5]" },
];

const MARKS = [
  { file: "kl-mark-dark.svg", tile: "bg-[#F5F5F5]", label: "Dark, for light backgrounds" },
  { file: "kl-mark-light.svg", tile: "bg-[#0A0A0A] ring-1 ring-inset ring-white/10", label: "Light, for dark backgrounds" },
];

/**
 * The Brand kit page, trimmed on 2026-12-06 at Kai's call ("too big, remove
 * all that is not necessary"): the construction drawing (after his Canva
 * construction sheet), the two mark files, the colours and the ZIP. The
 * lockup, rules and spec cards went; their facts live in the one line under
 * the drawing and in the ZIP's README.
 */
export default function BrandKit() {
  return (
    <main id="main" className={`page-top ${SHELL} pb-[clamp(64px,10vh,120px)]`}>
      <div className="mx-auto max-w-[720px]">
        <h1 className="type-title text-chalk">Brand kit</h1>
        <p className="type-body mt-2 max-w-[52ch]">
          The KL monogram, how it is built, and the files to use it.
        </p>
        <a href={KIT} download className="brand-download type-label mt-5">
          Download the brand kit (ZIP)
        </a>

        <section aria-labelledby="construction" className="mt-12">
          <h2 id="construction" className="type-label text-chalk">
            Construction
          </h2>
          <div className="mt-4 bg-[#FFFFFF] p-[clamp(16px,3vw,32px)]">
            <LogoBuild />
          </div>
          <p className="type-body mt-3">
            Every measurement is a multiple of x, the gap. Clear space 2x on every side. Minimum 24
            px tall. The full stop is always 50% grey.
          </p>
        </section>

        <section aria-labelledby="marks" className="mt-12">
          <h2 id="marks" className="type-label text-chalk">
            The mark
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-3">
            {MARKS.map((m) => (
              <li key={m.file}>
                <a
                  href={`/logo/${m.file}`}
                  download
                  className={`grid aspect-[16/9] place-items-center ${m.tile} transition-opacity hover:opacity-85`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/logo/${m.file}`} alt={`Download the ${m.label.toLowerCase()} mark (SVG)`} width={190} height={100} className="h-[26%] w-auto" />
                </a>
                <p className="type-body mt-2">{m.label}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="colour" className="mt-12">
          <h2 id="colour" className="type-label text-chalk">
            Colour
          </h2>
          <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
            {COLOURS.map((c) => (
              <li key={c.hex}>
                <div className={`aspect-square ${c.swatch}`} />
                <p className="type-body mt-2 text-chalk">{c.name}</p>
                <p className="type-ledger">{c.hex}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
