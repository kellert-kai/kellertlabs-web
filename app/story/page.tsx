import type { Metadata } from "next";

import { DotTitle } from "@/components/dot-title";
import { SHELL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Our Story",
  description: "How Kellert Labs started.",
  alternates: { canonical: "/story" },
};

/**
 * Our Story (Kai, 2026-12-09: "Add our Story page underneath Company";
 * 2026-12-17: "Keep our story page fairly blank and rename to Our Story").
 *
 * Kept blank on purpose: the wallpaper and the title only. The dated record,
 * the MOTIVATION. DISCIPLINE. OBSESSION. line and the intro line came off on
 * 2026-12-17 (Kai: "Remove the intro line"). Never write Kai's story for them
 * here.
 */
export default function Story() {
  return (
    <main id="main" className={`page-top ${SHELL} overflow-x-clip pb-[clamp(96px,14vh,176px)] min-h-[70vh]`}>
      <DotTitle name="story" as="h1" label="Our Story" />
    </main>
  );
}
