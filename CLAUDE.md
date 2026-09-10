@AGENTS.md

# kellertlabs.com (studio site)

The site for Kellert Labs Pty Ltd (ACN 701 212 213, registered 2026-08-08), the
parent studio of DARCE. **Since 2026-09-09 it is one page that says three
words, Motivation, Discipline, Obsession, and a footer**, plus the legal
centre. Kai's call. The camera demonstration, the research register, the
quotations, the plates, the statue and the wordmark were all removed that day;
the tree from that morning, with the old versions of this file, DESIGN.md and
PRODUCT.md, is archived at `../backups/web-before-three-words-2026-09-09-1846.tgz`.

**This site has no conversion goal.** No forms, no waitlist, no newsletter, no
lead capture, no CTA. Never add a capture mechanism.

The `@AGENTS.md` import carries the Next.js 16 warning: this version differs from
training data, read `node_modules/next/dist/docs/` before writing framework code.

## Stack

Next.js 16.3.0 App Router, React 19.2.4, Tailwind v4 (`@tailwindcss/postcss`, no
`tailwind.config`, tokens in the `@theme` block in `app/globals.css`),
TypeScript strict, lenis, `@vercel/speed-insights`. No framer-motion, no
MediaPipe, no three.js: all three have been removed after measurement or by
decision, and none should come back without a reason written here.
Repo `kellertlabs-web`, branch `main`. Constants in `lib/site.ts`.

## Commands

```bash
npm run dev     # port 3001, deliberately not 3000, so darce-web can run alongside
npm run build   # next build AND the gate. Vercel runs this, so the gate runs on deploy.
npm run gate    # the gate alone, against an existing .next
npm run lint
npm run check   # lint + build. Run before any commit.
npm run og      # regenerate app/opengraph-image.png from /dev/og, dev server up
```

No tests and no test runner, deliberately. Verification is `npm run check` plus
a render check; use `scripts/shot.mjs` for real pixels, the preview pane cannot
be trusted for anything gated on visibility.

## The gate (do not weaken)

`scripts/assert-budget.mjs` walks every prerendered `.next/server/app/**/*.html`
(the ground truth for what a browser fetches; Next's manifests are not stable
across versions), skipping internals and `/dev/*`, and fails if any route's
initial JavaScript exceeds **125 KB brotli** (noModule polyfill excluded) or
its images exceed **150 KB raw** or reference a file that is not on disk. It
is inside `build` on purpose: Vercel runs `npm run build`, so it runs on deploy.
If it fails, find out what was added; do not raise the number.

## The page

`app/page.tsx` renders `WORDS` from `lib/site.ts` as one h1 in
`.type-display-1`, server-rendered and settled (it is the LCP element). Every
display line is measured before it ships: a hidden span in the class at
`font-size:100px` after `document.fonts.ready`, width / 100, against the
binding line the clamp in `globals.css` was solved for (8.46em; "Motivation"
is 7.18em). The OG image is a picture and does not follow a string edit: after
changing `WORDS` or `DESCRIPTOR`, edit nothing else and run `npm run og`.

## The page, and the scroll

`app/page.tsx` renders `WORDS` from `lib/site.ts` as one real h1 (the LCP),
with a canvas over it that paints the same words as dot-matrix cells from
`lib/words.ts`, baked by `scripts/make-word-masks.mjs` from the site's own
display class. **Re-run that script whenever a word or a font axis changes;
never edit the masks.** They are baked at 88 rows, double what is ever
displayed, because the renderer coarsens in whole steps and averaging down
from a high-resolution master is what keeps the letterforms symmetric.
**A word is not a bitmap: it is placements of shared per LETTER bitmaps**, and
the renderer coarsens per letter from the letter's own left edge, which is
what makes two S's the same S at every screen width. The resting picture is
composed by blitting one crisp sprite per letter on whole device pixels, so a
repeated letter is pixel identical to its twin (verified from the rendered
pixels, 2026-09-09). **The cell is a whole number of DEVICE pixels and the
master is resampled at a fractional step to suit it, never the other way
round**: a pitch of 5.09 device pixels drops a pixel every eleventh column and
the seams read as a plaid over the type (fixed 2026-09-10). Do not go back to thresholding a whole word on one grid:
that is what made the two S's of OBSESSION different shapes. The red strike is
cells on the same grid, so it pixelates and scatters with the word.

On scroll, MOTIVATION and DISCIPLINE scatter and fade, OBSESSION zooms until
its MIDDLE letter, the middle S, fills the screen white, and the palette
follows. A pointer crossing the words scatters them too, on the
wordmark's recipe and its constants, composing with the scroll. **The push is
measured from where a cell is DRAWN, scroll throw included**, or a cursor
through the drifting cloud does nothing while the empty space the word left
stirs cells far away (fixed 2026-09-10). The KELLERT
wordmark (`components/wordmark*.tsx`, restored
2026-09-09) and the footer sit on the white page. One number, `--p`, from
`components/scroll-fade.tsx`; the ranges live in `lib/timeline.ts`; the
token remap on `html` is unlayered on purpose so it beats Tailwind's
`@layer theme`. Reduced motion: static cells, graphite page, no paints.
Details in `DESIGN.md`, Motion.

## Design system

Chalk on graphite, achromatic **except for one red strike** through MOTIVATION
and DISCIPLINE, which is the only colour on the site and carries the page's
argument; a second use of colour means the rule in `DESIGN.md`, Colour, needs
rewriting rather than stretching. Archivo expanded on the `wdth` axis. Type goes
through the `.type-*` classes in `globals.css`, never stacked utilities. Glass
is permitted on floating chrome only (the nav bar). The ledger rule is the
signature move. Section spacing goes through `.section-step*`. **Anton never
appears on this site.** Full doctrine in `DESIGN.md`.

## Copy rules

- **No em dashes and no en dashes**, anywhere, including alt text, meta
  descriptions and OG strings. Commas, periods, or restructure.
- Voice: direct, dry, no fluff. Never "we": it is one person.

## Legal centre

Six documents under `/legal`, authored as data in their page files with
`lib/legal.ts` as the registry and `components/legal.tsx` as the renderer,
native to this site's achromatic system. They defer to darce.app for product
terms. `EFFECTIVE_DATE` in `lib/legal.ts` is hand-bumped when a document's
content changes. **They are unreviewed drafts and still describe a camera
demonstration the site no longer has**; that pass is owed. The old `/privacy`
URL 308-redirects to `/legal/privacy` in `next.config.ts`.

## Deploy: git push only

Deploy with `git push origin main`. Never run `vercel deploy` from this repo and
do not create a `.vercel/` link here (the exact inverse of `../../DARCE/web`).
Production must always equal `origin/main`.

## DNS (read before touching)

`kellertlabs.com` is registered at **Squarespace**, DNS is served by
`nsb1..nsb4.squarespacedns.com`, and **the zone is DNSSEC-signed**. **Never move
the nameservers to Vercel**: it does not support DNSSEC, and delegating without
first removing the DS record breaks validation of the whole zone, including MX,
which kills Google Workspace mail with a 24 hour recovery window. The site is
pointed at Vercel by the apex A record and the `www` CNAME only. MX, SPF, DMARC
and the `google-site-verification` TXT are never touched.
