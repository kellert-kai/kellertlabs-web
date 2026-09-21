#!/usr/bin/env node
/**
 * Build gate. Two assertions, applied to EVERY public route:
 *
 *   1. That route's initial JavaScript stays inside the brotli budget.
 *   2. That route's images stay inside their budgets, first load and lazy
 *      separately, and every image it references exists on disk.
 *
 * Part of `npm run build`, so Vercel runs it on every deploy.
 *
 * This is the successor to assert-no-mediapipe-in-entry.mjs (2026-08-09 to
 * 2026-09-09), which also policed a pose model and a canvas rig out of the
 * entry bundle. Both left the site on 2026-09-09; the budgets stay because a
 * page this small has no excuse to get heavy, and the measurement method
 * stays because it was right: the prerendered HTML is the ground truth for
 * what a browser fetches, and Next's manifests are not stable across versions.
 *
 * Run standalone:  npm run gate
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";

const ROOT = process.cwd();
const APP_DIR = join(ROOT, ".next/server/app");

/**
 * Measured 2026-08-09: 112.1 KB brotli for Next + React + Speed Insights on an
 * empty page. 125 KB leaves room for Lenis and the page and fails loudly on an
 * animation library, a component library, or a non-tree-shakable icon pack.
 */
const BUDGET_BYTES = 125 * 1024;
/** Raw, not brotli: AVIF and JPEG are already compressed. */
const IMAGE_BUDGET_BYTES = 150 * 1024;
/**
 * Images marked loading="lazy" are not part of the first load: the browser
 * fetches them only as the reader scrolls near them. They get their own,
 * stated budget rather than a quiet rise in the one above. Added 2026-09-19
 * for the Library's covers, which sit several screens down the page and need
 * 2x resolution to be sharp. The number is a decision: raise it only with a
 * reason written here.
 */
const LAZY_IMAGE_BUDGET_BYTES = 450 * 1024;

function fail(message, detail) {
  console.error(`\n\x1b[31mFAIL\x1b[0m  ${message}`);
  if (detail) console.error(detail);
  process.exit(1);
}
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

/** Every prerendered public route. Next internals and /dev/* are skipped. */
function discoverRoutes(dir = APP_DIR, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      discoverRoutes(full, out);
      continue;
    }
    if (!entry.name.endsWith(".html") || entry.name.startsWith("_")) continue;
    const rel = relative(APP_DIR, full).split(sep).join("/");
    if (rel === "dev" || rel.startsWith("dev/")) continue;
    out.push({ route: rel === "index.html" ? "/" : "/" + rel.replace(/\.html$/, ""), file: full });
  }
  return out;
}

const brCache = new Map();
function brotliSize(file, source) {
  if (!brCache.has(file)) {
    brCache.set(
      file,
      brotliCompressSync(source, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
    );
  }
  return brCache.get(file);
}

/**
 * The chunks a first load fetches: <script src> plus preload and modulepreload
 * links. The `noModule` polyfill chunk is excluded from the byte total because
 * modern browsers never download it.
 */
function initialScriptSet(html) {
  const tags = [
    ...html.matchAll(/<script\b([^>]*?)\bsrc="(\/_next\/static\/[^"]+\.js)"([^>]*)>/gi),
  ].map((m) => ({ url: m[2], legacy: /\bnomodule\b/i.test(m[1] + m[3]) }));
  for (const m of html.matchAll(
    /<link\b[^>]*?\brel="(?:module)?preload"[^>]*?\bhref="(\/_next\/static\/[^"]+\.js)"[^>]*>/gi,
  )) {
    tags.push({ url: m[1], legacy: false });
  }
  const byUrl = new Map();
  for (const t of tags) {
    const prev = byUrl.get(t.url);
    if (!prev || (prev.legacy && !t.legacy)) byUrl.set(t.url, t);
  }
  return [...byUrl.values()];
}

/**
 * Images, worst case per element: a <picture> or a srcset is several files and
 * one download, so an element costs its largest candidate.
 */
function imageElements(html) {
  const groups = [];
  const resolve = (url) => {
    const clean = url.split("?")[0].split("#")[0];
    if (!clean.startsWith("/")) return null;
    return {
      url: clean,
      file: clean.startsWith("/_next/")
        ? join(ROOT, ".next", clean.replace("/_next/", ""))
        : join(ROOT, "public", clean),
    };
  };
  const fromSrcset = (v) => v.split(",").map((p) => p.trim().split(/\s+/)[0]).filter(Boolean);
  // A second element pointing at exactly the same file(s) is not a second
  // download: the browser fetches a URL once. Counting it again would charge
  // the budget for bytes nobody transfers (the Library's open book reuses the
  // row's cover, 2026-09-19). Different URLs are still counted in full.
  const seen = new Set();
  const add = (urls, lazy = false) => {
    const key = urls.map((u) => u.split("?")[0].split("#")[0]).sort().join(" ");
    if (seen.has(key)) return;
    seen.add(key);
    const candidates = [];
    const missing = [];
    for (const u of urls) {
      const hit = resolve(u);
      if (!hit) continue;
      if (!existsSync(hit.file)) missing.push(hit.url);
      else candidates.push(statSync(hit.file).size);
    }
    if (candidates.length || missing.length) groups.push({ bytes: Math.max(0, ...candidates), missing, lazy });
  };
  let rest = html;
  for (const m of html.matchAll(/<picture\b[\s\S]*?<\/picture>/gi)) {
    rest = rest.replace(m[0], "");
    const urls = [];
    for (const s of m[0].matchAll(/\bsrcset="([^"]+)"/gi)) urls.push(...fromSrcset(s[1]));
    for (const s of m[0].matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/gi)) urls.push(s[1]);
    add(urls);
  }
  for (const m of rest.matchAll(/<img\b([^>]*)>/gi)) {
    const urls = [];
    const srcset = /\bsrcset="([^"]+)"/i.exec(m[1]);
    if (srcset) urls.push(...fromSrcset(srcset[1]));
    const src = /\bsrc="([^"]+)"/i.exec(m[1]);
    if (src) urls.push(src[1]);
    add(urls, /\bloading="lazy"/i.test(m[1]));
  }
  return groups;
}

const routes = discoverRoutes().sort((a, b) => a.route.localeCompare(b.route));
if (!routes.length) fail("No prerendered routes under .next/server/app. Run `next build` first.");
if (!routes.some((r) => r.route === "/")) fail("The home route is missing from the prerendered output.");

const reports = routes.map(({ route, file }) => {
  const html = readFileSync(file, "utf8");
  const scripts = initialScriptSet(html);
  if (!scripts.length) fail(`Parsed zero script references out of ${route}. The markup shape changed.`);
  let totalBr = 0;
  for (const { url, legacy } of scripts) {
    const chunk = join(ROOT, ".next", url.replace("/_next/", ""));
    if (!existsSync(chunk) || legacy) continue;
    totalBr += brotliSize(chunk, readFileSync(chunk));
  }
  const images = imageElements(html);
  return {
    route,
    totalBr,
    imageBytes: images.filter((g) => !g.lazy).reduce((s, g) => s + g.bytes, 0),
    lazyBytes: images.filter((g) => g.lazy).reduce((s, g) => s + g.bytes, 0),
    missing: images.flatMap((g) => g.missing),
  };
});

console.log(`\nInitial JS per route (brotli, modern browsers, budget ${kb(BUDGET_BYTES)})`);
for (const r of reports) {
  console.log(`  ${kb(r.totalBr).padStart(9)}   ${r.route}${r.totalBr > BUDGET_BYTES ? " \x1b[31mOVER\x1b[0m" : ""}`);
}
const withImages = reports.filter((r) => r.imageBytes || r.lazyBytes || r.missing.length);
if (withImages.length) {
  console.log(
    `\nImages per route (worst case per element; first load budget ${kb(IMAGE_BUDGET_BYTES)}, lazy budget ${kb(LAZY_IMAGE_BUDGET_BYTES)})`,
  );
  for (const r of withImages) {
    console.log(`  ${kb(r.imageBytes).padStart(9)} first load   ${kb(r.lazyBytes).padStart(9)} lazy   ${r.route}`);
  }
}

const broken = reports.filter((r) => r.missing.length);
if (broken.length) {
  fail(
    `${broken.length} route(s) reference an image that is not on disk.`,
    broken.flatMap((r) => r.missing.map((u) => `  ${r.route}  ${u}`)).join("\n"),
  );
}
const overImages = reports.filter((r) => r.imageBytes > IMAGE_BUDGET_BYTES);
if (overImages.length) {
  fail(`Images over ${kb(IMAGE_BUDGET_BYTES)} on: ${overImages.map((r) => r.route).join(", ")}.`);
}
const overLazy = reports.filter((r) => r.lazyBytes > LAZY_IMAGE_BUDGET_BYTES);
if (overLazy.length) {
  fail(`Lazy images over ${kb(LAZY_IMAGE_BUDGET_BYTES)} on: ${overLazy.map((r) => r.route).join(", ")}.`);
}
const over = reports.filter((r) => r.totalBr > BUDGET_BYTES);
if (over.length) {
  fail(
    `Initial JS over the ${kb(BUDGET_BYTES)} budget on ${over.length} route(s).`,
    over.map((r) => `  ${r.route}  ${kb(r.totalBr)}`).join("\n") +
      "\n\n  Find out what was added. Do not raise the number reflexively.",
  );
}
const heaviest = reports.reduce((a, b) => (b.totalBr > a.totalBr ? b : a));
console.log(
  `\n\x1b[32mOK\x1b[0m  ${reports.length} routes checked; heaviest ${heaviest.route} at ${kb(heaviest.totalBr)} of ${kb(BUDGET_BYTES)}.\n`,
);
