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
 * Kept near blank on purpose: the wallpaper, the title and one line. The
 * dated record and the MOTIVATION. DISCIPLINE. OBSESSION. line came off on
 * 2026-12-17. Never write Kai's story for them here.
 */
export default function Story() {
  return (
    <main id="main" className={`page-top ${SHELL} overflow-x-clip pb-[clamp(96px,14vh,176px)] min-h-[70vh]`}>
      <DotTitle name="story" as="h1" label="Our Story" />
      <p className="type-lede mt-6">
        A one-person studio on the Sunshine Coast, building the things it wants to exist.
      </p>
    </main>
  );
}
