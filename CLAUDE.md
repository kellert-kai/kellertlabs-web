@AGENTS.md

# kellertlabs.com (studio site)

The site for Kellert Labs Pty Ltd (ACN 701 212 213, registered 2026-08-08), the
parent studio of DARCE. Positioning: a research studio for **human performance,
broadly**: health, fitness, engineering, MMA.

**This site has no conversion goal.** No forms, no waitlist, no newsletter, no
lead capture, no CTA funnel. The single KPI is that a visitor thinks "this is so
cool". If a change does not serve craft, restraint, or the interactive hero, it
does not belong here. Never add a capture mechanism.

The `@AGENTS.md` import carries the Next.js 16 warning: this version differs from
training data, read `node_modules/next/dist/docs/` before writing framework code.

## Stack

Next.js 16.3.0 App Router, React 19.2.4, Tailwind v4 (`@tailwindcss/postcss`, no
`tailwind.config` file, all tokens in the `@theme` block in `app/globals.css`),
TypeScript strict, framer-motion, lenis, `@vercel/speed-insights`.
Repo `kellertlabs-web`, branch `main`. Constants in `lib/site.ts`.

Next is pinned to 16.3.0 rather than the 16.2.6 that darce.app uses: 16.2.x
carries nine high-severity advisories that 16.3.0 patches. Verified `npm audit`
clean on 2026-08-09.

## Commands

```bash
npm run dev     # port 3001, deliberately not 3000, so darce-web can run alongside
npm run build
npm run lint
npm run check   # lint + build + the bundle gate. This is the gate before any commit.
```

There are no tests and no test runner, deliberately, matching the sibling.
Verification is `npm run check` plus a render check in the browser preview.

## The bundle gate (do not weaken)

`scripts/assert-no-mediapipe-in-entry.mjs` enforces the central promise of this
site: **the pose model costs zero bytes until the visitor asks for it.** It parses
the prerendered HTML at `.next/server/app/index.html` (ground truth, and stable
across Next versions in a way the build manifests are not) and fails if either:

1. any initial chunk contains MediaPipe, or
2. modern-browser initial JS exceeds 125 KB brotli.

The `noModule` polyfill chunk is excluded from the budget because modern browsers
never download it. Measured baseline 2026-08-09: 112.1 KB br for Next + React +
Speed Insights on an empty page.

If the budget fails, find out what was added. Do not raise the number reflexively.

## Deploy: git push only

- **Deploy with `git push origin main`. Never run `vercel deploy` from this repo,**
  and do not create a `.vercel/` link here.
- This is the exact inverse of `../../DARCE/web`, which is CLI-only because its
  commits are authored by a GitHub account that is not the Vercel Hobby team
  owner. That trap is avoided here by making the repo public (Vercel's
  commit-author restriction applies only to private repos) and by pinning a
  per-repo commit identity to the GitHub noreply address of the connected account.
- Production must always equal `origin/main`. If they ever diverge, something is
  wrong with the integration, not with the workflow.

## Design system

**In one line: chalk on graphite. Colour is reserved for evidence.**

The site is achromatic. The only two coloured objects are the two pieces of real
evidence: the DARCE specimen plate (something shipped) and the live mirrored
figure plus its telemetry (something happening right now). Claims are colourless.

- Never introduce a third colour, an accent, a status green, a warning amber, a
  gradient, glass, backdrop-blur, a shadow, a texture, or a card.
- `--color-live` may only appear while the camera is running.
- The specimen tokens may only appear inside `components/specimen-plate.tsx`.
  The colour is quoted; the typography is not. **Anton never appears on this site.**
- Type goes through the `.type-*` classes in `globals.css`, never stacked
  utilities. Archivo's expanded `wdth` axis is the basis of the separation from
  DARCE's condensed Anton, and `font-variation-settings` cannot be a Tailwind
  token, so bundling it into the class is the only way it cannot be forgotten.
- Signature move is the **ledger rule**, not a mono eyebrow. The eyebrow is
  DARCE's and is banned here.
- **Mono is reserved for things that are true and countable.** If a line cannot
  be checked, it does not get to be mono.
- **Motion is caused, never ambient.** Nothing loops beside text being read;
  every moving thing is triggered by the reader's scroll, hover, press or the
  camera. Full doctrine in `DESIGN.md`'s Motion section.

## Copy rules

- **No em dashes and no en dashes**, anywhere, including alt text, meta
  descriptions and OG strings. Commas, periods, or restructure.
- Voice: technical, direct, dry, no fluff. A studio speaking, not a coach.
- Never give Health, Fitness or MMA a logo wall, a testimonial, a "trusted by", a
  fake metric, or a screenshot of something that does not exist.
- **Never ship a register row without a STATUS and a falsifier.** If a new line
  cannot state what would close it, it is not ready to be on the page.

## Camera and privacy (non-negotiable)

The hero requests camera access. The published claim is that nothing leaves the
device, and that claim is load-bearing under Australian Consumer Law s 18
regardless of the Privacy Act small-business exemption.

- No analytics event may carry pose data. No `fetch` or `sendBeacon` may fire
  from the pose module. No `canvas.toDataURL()` may leave the client.
- Speed Insights is suppressed while live mode runs, because the on-page
  `NETWORK REQUESTS SINCE CAMERA ON: 0` counter must stay literally true.
- MediaPipe wasm and weights are **self-hosted** in `public/pose/<version>/` and
  committed. Never switch to a CDN: it breaks the provable-privacy story and
  makes the hero depend on a third party being up.
- `Permissions-Policy: camera=(self)` in `next.config.ts` is load-bearing. The
  common hardening value `camera=()` makes `getUserMedia` reject with
  `NotAllowedError`, indistinguishable from the user clicking Block.

## DNS (read before touching)

`kellertlabs.com` is registered at **Squarespace** (not GoDaddy), DNS is served by
`nsb1..nsb4.squarespacedns.com`, and **the zone is DNSSEC-signed**.

**Never move the nameservers to Vercel.** Vercel does not support DNSSEC, so
delegating without first removing the DS record breaks validation of the entire
zone at most resolvers, including MX, which kills Google Workspace mail with a
24 hour recovery window. darce.app got away with the nameserver move only because
it has no DS record.

The site is pointed at Vercel by changing the apex A record and the `www` CNAME
only. MX, SPF, DMARC and the `google-site-verification` TXT are never touched.
