import type { Metadata } from "next";

import { DotTitle } from "@/components/dot-title";
import { LedgerRule } from "@/components/motion";
import { ACN, LOCATION, PRODUCTS, SHELL, WORDS } from "@/lib/site";

export const metadata: Metadata = {
  title: "Story",
  description: "How Kellert Labs started, and what it makes.",
  alternates: { canonical: "/story" },
};

/**
 * The story page (Kai, 2026-12-09: "Add our Story page underneath Company").
 *
 * Until Kai writes the story in their own words, this page says only what is
 * already on the record elsewhere on the site: the company and when it was
 * registered, where it is, and the two products in their own sites' words.
 * Never write Kai's story for them here.
 */
const RECORD = [
  { when: "08.08.2026", what: "Kellert Labs Pty Ltd is registered.", note: `ACN ${ACN}` },
  ...PRODUCTS.map((p) => ({ when: p.status, what: `${p.name}. ${p.line}`, note: p.host, href: p.href })),
];

export default function Story() {
  return (
    <main id="main" className={`page-top ${SHELL} pb-[clamp(96px,14vh,176px)]`}>
      <LedgerRule index="Story" fact={LOCATION} />
      <DotTitle name="story" as="h1" label="Story" className="mt-[clamp(40px,6vh,72px)]" />
      <p className="type-lede mt-6">
        A one-person studio on the Sunshine Coast, building the things it wants to exist.
      </p>

      <ol className="story-record mt-[clamp(48px,8vh,96px)]">
        {RECORD.map((r) => (
          <li key={r.what}>
            <span className="type-ledger">{r.when}</span>
            <span className="type-title text-chalk">{r.what}</span>
            {"href" in r && r.href ? (
              <a href={r.href} target="_blank" rel="noopener" className="type-footer-link">
                <span>
                  {r.note}
                  <span className="sr-only"> (opens in a new tab)</span>
                </span>
              </a>
            ) : (
              <span className="type-ledger">{r.note}</span>
            )}
          </li>
        ))}
      </ol>

      <p className="type-display-3 text-chalk mt-[clamp(72px,12vh,144px)]">
        {WORDS.join(". ")}.
      </p>
    </main>
  );
}
