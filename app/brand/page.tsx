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
  { file: "kl-mark-light.svg", label: "Light", swatch: "bg-[#F5F5F5]" },
  { file: "kl-mark-dark.svg", label: "Dark", swatch: "bg-[#0A0A0A] ring-1 ring-inset ring-white/25" },
  { file: "kl-mark-grey.svg", label: "Grey", swatch: "bg-[#808080]" },
];

function DownloadIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="square">
      <path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M3 13.5h10" />
    </svg>
  );
}

function Rail() {
  return (
    <span aria-hidden="true" className="brand-rail">
      <span />
      <span />
      <span />
    </span>
  );
}

/**
 * The Brand kit page, laid out like darce.app's press page since 2026-12-06
 * (Kai: "more full screen like darce", no white panel): a short centred
 * heading, the construction drawing across nearly the full width on the
 * page's black, and the downloads straight under it, the main one between two
 * dimension rails. Then the colours. Corners are square, like the top bar.
 */
export default function BrandKit() {
  return (
    <main id="main" className="page-top overflow-x-clip pb-[clamp(64px,10vh,120px)]">
      {/* No visible title since 2026-12-09 (Kai: "Remove brand kit title");
          the h1 stays for screen readers and the page outline. */}
      <h1 className="sr-only">Brand kit</h1>

      <section aria-label="Logo construction" className="mx-auto max-w-[80rem] px-4 sm:px-10">
        <LogoBuild className="mx-auto" />

        <div className="mx-auto mt-8 flex max-w-[64rem] flex-col items-center gap-4">
          <div className="flex w-full items-center gap-6">
            <Rail />
            <a
              href={KIT}
              download
              className="inline-flex h-13 w-full items-center gap-3 bg-chalk px-6 text-base font-medium text-void transition-opacity hover:opacity-85 sm:w-auto sm:shrink-0"
            >
              Download brand kit
              <span className="text-void/55">ZIP</span>
              <span className="ml-auto pl-2">
                <DownloadIcon />
              </span>
            </a>
            <Rail />
          </div>
          <ul className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:justify-center">
            {MARKS.map((m) => (
              <li key={m.file}>
                <a
                  href={`/logo/${m.file}`}
                  download
                  className="flex h-11 items-center justify-center gap-2.5 border border-white/15 bg-white/[0.03] px-3 text-sm text-chalk transition-colors hover:border-white/30 hover:bg-white/[0.07] sm:px-4"
                >
                  <span aria-hidden="true" className={`size-4 shrink-0 ${m.swatch}`} />
                  <span>
                    {m.label}
                    <span className="hidden sm:inline"> mark</span>
                  </span>
                  <span className="hidden text-chalk-2 sm:inline">SVG</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="colour" className={`${SHELL} mt-[clamp(64px,10vh,120px)]`}>
        <div className="mx-auto max-w-[64rem]">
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
        </div>
      </section>
    </main>
  );
}
