# PRODUCT.md — Kellert Labs

Product truth only. Visual decisions live in DESIGN.md. Rewritten 2026-09-09.

## What this is

The website for **Kellert Labs Pty Ltd** (ACN 701 212 213, registered
2026-08-08, Australia), the parent studio of DARCE. Solo founder: Kai Kellert.

**Since 2026-09-09 the site is one page that says three words, and a footer.**
Motivation. Discipline. Obsession. Kai's call, replacing a page that had grown
a camera demonstration, a public research register, sourced Greek quotations
with museum plates, a statue and a wordmark. All of it was removed the same
day; the working tree from that morning is archived at
`../backups/web-before-three-words-2026-09-09-1846.tgz`, with the old
PRODUCT.md, DESIGN.md and CLAUDE.md inside it, in case any of it is wanted
back.

## What must stay true

- **No conversion goal.** No forms, no waitlist, no newsletter, no lead capture,
  no CTA. The footer carries a mail link and the one outbound link, darce.app.
- **No em dashes and no en dashes**, anywhere, including alt text, meta
  descriptions and OG strings.
- **The legal centre stays.** Six documents under `/legal`, scoped to the studio
  and this website, deferring to darce.app for product terms. They are
  unreviewed drafts and still describe the in-browser camera demonstration the
  site no longer has: that copy needs a pass before anyone relies on it, and
  `EFFECTIVE_DATE` in `lib/legal.ts` is bumped by hand when it changes.
- **Kellert Labs must not look like DARCE.** See DESIGN.md.
- The page must stay light. The gate (`scripts/assert-budget.mjs`) enforces a
  125 KB brotli JavaScript budget and a 150 KB image budget per route, on
  every deploy.

## Audience

Technically literate visitors: engineers, founders, collaborators, press, and
platform reviewers who need to see a credible company behind DARCE. The three
words are for them to read, not to be sold.
