import { Archivo, Instrument_Sans, IBM_Plex_Mono, Inter } from "next/font/google";

/**
 * Three families, each chosen against a specific alternative:
 *
 * Archivo (display) — set at wdth 108-118 it is an EXPANDED grotesque. DARCE's
 * Anton is ultra-condensed and single-weight. Expanded vs condensed is the
 * widest systematic separation available on the one axis a reader actually
 * perceives at 168px, and wide letterforms echo the horizontal shoulder line of
 * the figure they sit behind.
 *
 * Instrument Sans (body) — not Inter. Inter is DARCE's body face and is now the
 * default typeface of the internet. Instrument has a squarer neo-grotesque
 * skeleton and a high x-height that survives chalk on graphite.
 *
 * IBM Plex Mono — not JetBrains Mono, which is DARCE's. Plex reads as a research
 * institution rather than an IDE, and its tabular figures are unambiguous at
 * 12px, which matters because the telemetry line is a load-bearing claim.
 */

export const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-archivo",
  preload: true,
});

export const instrument = Instrument_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument",
  preload: true,
});

// Not a variable font, so explicit weights. 400 for data readouts, 500 for the
// ledger rule's uppercase facts.
export const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-plex-mono",
  preload: false,
});

// Inter, for the "KELLERT LABS" wordmark ONLY (the KL monogram brand kit,
// 2026-11-22: the wordmark is live text in Inter, set beside the mark). It is
// the one place Inter appears; body text stays Instrument Sans, for the reason
// above. One weight, so one small file.
export const inter = Inter({
  subsets: ["latin"],
  weight: ["600"],
  display: "swap",
  variable: "--font-inter",
  preload: true,
});

export const fontVariables = `${archivo.variable} ${instrument.variable} ${plexMono.variable} ${inter.variable}`;
