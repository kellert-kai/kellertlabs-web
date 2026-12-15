import type { Metadata } from "next";

import { DownloadLink } from "@/components/download-link";
import { LogoBuild } from "@/components/logo-build";
import { SHELL } from "@/lib/site";
import { ShapeFieldMount } from "@/components/shape-field-mount";

export const metadata: Metadata = {
  title: "Press Centre",
  description: "The Kellert Labs monogram, how it is built, its colours, and the files to use it.",
  alternates: { canonical: "/press" },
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
    <>
    <main id="main" className="brand-page page-top overflow-x-clip pb-[clamp(64px,10vh,120px)]">
      {/* No visible title since 2026-12-08 (Kai); the heading stays for screen readers. */}
      <h1 className="sr-only">Press Centre</h1>

      <section aria-label="Logo construction" className="mx-auto max-w-[80rem] px-4 sm:px-10">
        <LogoBuild className="mx-auto" />

        <div className="mx-auto mt-8 flex max-w-[64rem] flex-col items-center gap-4">
          <div className="flex w-full items-center gap-6">
            <Rail />
            <DownloadLink
              href={KIT}
              className="inline-flex h-13 w-full items-center justify-between gap-3 bg-chalk px-6 text-base font-medium text-void hover:opacity-90 sm:w-auto sm:min-w-[20rem] sm:shrink-0"
            >
              Download brand kit
              <span className="pl-2">
                <DownloadIcon />
              </span>
            </DownloadLink>
            <Rail />
          </div>
          <ul className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:justify-center">
            {MARKS.map((m) => (
              <li key={m.file}>
                <DownloadLink
                  href={`/logo/${m.file}`}
                  className="flex h-12 items-center justify-center gap-2.5 glass-panel px-4 text-sm text-chalk"
                >
                  <span aria-hidden="true" className={`size-4 shrink-0 ${m.swatch}`} />
                  <span>{m.label} mark</span>
                  <span className="text-chalk-2">SVG</span>
                </DownloadLink>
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
    {/* The home page's wallpaper on every page (Kai, 2026-12-15). */}
    <ShapeFieldMount />
    </>
  );
}
