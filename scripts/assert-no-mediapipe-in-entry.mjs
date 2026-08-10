#!/usr/bin/env node
/**
 * Build gate. Three assertions, all protecting the central premise of this
 * site: the pose model costs ZERO bytes until the visitor asks for it, and the
 * page it sits on stays light enough to prove the point.
 *
 *   1. No MediaPipe code in the initial script set for `/`.
 *   2. No pose rig or keyframes in that set either.
 *   3. The initial JS stays inside the brotli budget.
 *
 * Why parse the prerendered HTML rather than a build manifest: Next's manifest
 * shape is not stable across versions (16.3 + Turbopack has no
 * app-build-manifest.json at all, which is what an earlier version of this
 * script assumed). The prerendered HTML is the ground truth, because it is
 * literally what the browser receives, and it keeps working when the internals
 * move again.
 *
 * Run after `next build`:  node scripts/assert-no-mediapipe-in-entry.mjs
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const ROOT = process.cwd();
const HTML = join(ROOT, ".next/server/app/index.html");

/**
 * Brotli, matching how Vercel's edge serves these files, and counting only what
 * a MODERN browser downloads (the `noModule` polyfill chunk is excluded, see
 * below).
 *
 * Grounded in measurement, not estimate. Measured 2026-08-09:
 *   empty scaffold (Next 16.3 + React 19 + speed-insights)  112.1 KB
 *   with framer-motion via LazyMotion + domAnimation        140.4 KB  (failed)
 *   with framer removed, all sections built                 117.9 KB
 *
 * framer was removed rather than accommodated. LazyMotion with domAnimation
 * still shipped framer's layout `projection` engine, which this page never
 * uses, for four effects that are CSS transitions. See components/motion.tsx.
 *
 * 125 KB leaves ~7 KB of headroom over the built page and still fails loudly on
 * what actually matters: an animation library, a component library, or a
 * non-tree-shakable icon package.
 *
 * If this needs raising, find out what was added first.
 */
const BUDGET_BYTES = 125 * 1024;

/** Markers that would indicate the pose engine leaked into the entry. */
const FORBIDDEN = [/@mediapipe/i, /tasks-vision/i, /PoseLandmarker/, /FilesetResolver/];

/**
 * Markers that would indicate the RIG and its keyframes leaked into the entry.
 *
 * The rig plus the 23 authored keyframes is what every canvas figure on this
 * page is built from, and it is the reason the vignettes live behind
 * `components/vignettes/chunk`. It is also invisible: nothing errors when it
 * lands in the entry, the page just gets several KB heavier, which is how the
 * Vision section quietly cost 11 KB once already (components/vision-static.tsx
 * records that one).
 *
 * These two names are the right probe for three reasons. They exist ONLY in
 * lib/pose/rig.ts and lib/pose/autonomous-keyframes.ts. They are object
 * property keys, which minifiers leave alone by default, so they survive a
 * production build: verified 2026-08-11 by finding both in the built lazy
 * chunks that carry the rig and in neither of the entry chunks. And they are
 * specific enough that a match cannot mean anything else.
 */
const RIG_FORBIDDEN = [/lArmScale/, /lLegScale/];

function fail(message, detail) {
  console.error(`\n[31mFAIL[0m  ${message}`);
  if (detail) console.error(detail);
  process.exit(1);
}

if (!existsSync(HTML)) {
  fail(
    "No prerendered HTML at .next/server/app/index.html.",
    "Run `npm run build` first. If `/` stopped being statically prerendered, that is\n" +
      "itself a regression worth investigating: this site must be fully static.",
  );
}

const html = readFileSync(HTML, "utf8");

// Everything the browser fetches on first load: <script src> plus preload and
// modulepreload <link href>. A preloaded chunk is still downloaded, so both count.
//
// The one exclusion is `noModule`: that chunk is Next's legacy polyfill bundle,
// fetched ONLY by browsers without ES module support. Counting it against the
// modern-browser budget overstates real-world weight by ~34 KB. It is still
// scanned for MediaPipe, because a leak there is still a leak.
const tags = [
  ...html.matchAll(/<script\b([^>]*?)\bsrc="(\/_next\/static\/[^"]+\.js)"([^>]*)>/gi),
].map((m) => ({
  url: m[2],
  legacy: /\bnomodule\b/i.test(m[1] + m[3]),
}));

for (const m of html.matchAll(
  /<link\b[^>]*?\brel="(?:module)?preload"[^>]*?\bhref="(\/_next\/static\/[^"]+\.js)"[^>]*>/gi,
)) {
  tags.push({ url: m[1], legacy: false });
}

// Dedupe, preferring a modern (counted) entry over a legacy one for the same URL.
const byUrl = new Map();
for (const t of tags) {
  const prev = byUrl.get(t.url);
  if (!prev || (prev.legacy && !t.legacy)) byUrl.set(t.url, t);
}
const referenced = [...byUrl.values()].sort((a, b) => a.url.localeCompare(b.url));

if (referenced.length === 0) {
  fail(
    "Parsed zero script references out of the prerendered HTML.",
    "The markup shape likely changed. Fix this script before trusting it.",
  );
}

let totalBr = 0;
let legacyBr = 0;
const offenders = [];
const rigOffenders = [];
const rows = [];

for (const { url, legacy } of referenced) {
  const file = join(ROOT, ".next", url.replace("/_next/", ""));
  if (!existsSync(file)) continue;

  const source = readFileSync(file);
  const br = brotliCompressSync(source, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
  }).length;

  if (legacy) legacyBr += br;
  else totalBr += br;
  rows.push({ url, br, legacy });

  const text = source.toString("utf8");
  const hits = FORBIDDEN.filter((re) => re.test(text)).map(String);
  if (hits.length) offenders.push({ url, hits });

  // The rig is scanned in the same pass, but only for chunks a modern browser
  // actually downloads. The noModule bundle is exempt from the byte budget for
  // the same reason, and a rig leak there would be a leak nobody pays for.
  if (!legacy) {
    const rigHits = RIG_FORBIDDEN.filter((re) => re.test(text)).map(String);
    if (rigHits.length) rigOffenders.push({ url, hits: rigHits });
  }
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

console.log(`\nInitial script set for / (${rows.length} chunks, brotli)`);
for (const r of rows.sort((a, b) => b.br - a.br)) {
  const name = r.url.replace("/_next/static/chunks/", "");
  console.log(
    `  ${kb(r.br).padStart(9)}   ${name}${r.legacy ? "   (noModule, legacy only, not counted)" : ""}`,
  );
}
console.log(`  ${"-".repeat(46)}`);
console.log(`  ${kb(totalBr).padStart(9)}   modern browsers  [budget ${kb(BUDGET_BYTES)}]`);
console.log(`  ${kb(legacyBr).padStart(9)}   legacy polyfill, excluded`);

if (offenders.length) {
  fail(
    "MediaPipe leaked into the initial bundle for /.",
    offenders
      .map((o) => `  ${o.url}\n    matched: ${o.hits.join(", ")}`)
      .join("\n") +
      "\n\n  MediaPipe must only be reached through the `await import()` inside\n" +
      "  lib/pose/engine.ts, which itself is only called from a click handler.\n" +
      "  A static import anywhere in that chain pulls several MB onto first load\n" +
      "  and breaks the one thing this page promises.",
  );
}

if (rigOffenders.length) {
  fail(
    "The pose rig and its keyframes leaked into the initial bundle for /.",
    rigOffenders
      .map((o) => `  ${o.url}\n    matched: ${o.hits.join(", ")}`)
      .join("\n") +
      "\n\n  The rig (lib/pose/rig.ts) and the keyframes (autonomous-keyframes.ts)\n" +
      "  are reachable from the entry ONLY through a lazy boundary. Every canvas\n" +
      "  vignette must stay behind `components/vignettes/chunk`, which\n" +
      "  components/vignettes/mount.tsx reaches through React.lazy and nothing\n" +
      "  else. The usual cause is a client component importing a value, not just\n" +
      "  a type, from lib/pose, or a server-rendered still being rendered from\n" +
      "  INSIDE the client switch instead of passed to it as a prop. That second\n" +
      "  one cost 11 KB once already, see components/vision-static.tsx.",
  );
}

if (totalBr > BUDGET_BYTES) {
  fail(
    `Initial JS is ${kb(totalBr)} brotli, over the ${kb(BUDGET_BYTES)} budget.`,
    "  Budget: Next+React baseline ~90-105 KB, framer-motion via LazyMotion ~15 KB,\n" +
      "  lenis ~4 KB, speed-insights ~1 KB. There is no room for a component library\n" +
      "  or a non-tree-shakable icon package. Check what was just added.",
  );
}

console.log(
  `\n[32mOK[0m  No MediaPipe in the entry, and ${kb(totalBr)} is inside the ${kb(BUDGET_BYTES)} budget.\n`,
);
