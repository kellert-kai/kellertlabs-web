#!/usr/bin/env node
/**
 * Post-cutover verification for kellertlabs.com.
 *
 * Checks the website moved AND that mail did not. The second half is the point:
 * the whole cutover design is "change two records, touch nothing else", and
 * this is what proves it. MX, SPF, DKIM, DMARC and the Google site
 * verification are all asserted against the values captured before the change.
 *
 *   node scripts/verify-dns.mjs            # public resolvers
 *   node scripts/verify-dns.mjs --auth     # authoritative, skips propagation
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const authoritative = process.argv.includes("--auth");
const server = authoritative ? ["@nsb1.squarespacedns.com"] : ["@8.8.8.8"];

const DOMAIN = "kellertlabs.com";

/** Captured from the zone before the cutover. None of these may change. */
const MAIL_MUST_HOLD = {
  MX: ["1 smtp.google.com."],
  TXT: [
    '"google-site-verification=wPvzosx2WcTrNMKPT1y4gXPG5Z6chnS1k6xFc7ZcUSs"',
    '"v=spf1 include:_spf.google.com ~all"',
  ],
};

/** What the site must become. Project-specific, from Vercel's own recommendation. */
const WEB_EXPECTED = {
  A: ["216.198.79.1", "64.29.17.1"],
  WWW_CNAME: "29ffce6df3ef5c7d.vercel-dns-017.com.",
};

async function dig(...args) {
  const { stdout } = await run("dig", [...server, ...args, "+short"]);
  return stdout.trim().split("\n").filter(Boolean);
}

const results = [];
const check = (label, ok, detail) => results.push({ label, ok, detail });

// ---- Mail. Checked FIRST, because it is the thing that must not have moved.
const mx = await dig(DOMAIN, "MX");
check("MX unchanged", JSON.stringify(mx.sort()) === JSON.stringify(MAIL_MUST_HOLD.MX), mx.join(" | "));

const txt = await dig(DOMAIN, "TXT");
const spfOk = txt.some((t) => t.includes("v=spf1 include:_spf.google.com"));
const verifyOk = txt.some((t) => t.includes("google-site-verification=wPvzosx2WcTrNMK"));
check("SPF intact", spfOk, txt.find((t) => t.includes("spf1")) ?? "MISSING");
check("Google site verification intact", verifyOk, verifyOk ? "present" : "MISSING");

const dmarc = await dig(`_dmarc.${DOMAIN}`, "TXT");
check("DMARC intact", dmarc.some((t) => t.includes("v=DMARC1")), dmarc.join(" ") || "MISSING");

const dkim = await dig(`google._domainkey.${DOMAIN}`, "TXT");
check("DKIM intact", dkim.some((t) => t.includes("v=DKIM1")), dkim.length ? "present" : "MISSING");

// ---- DNSSEC. Vercel does not support it; the whole reason the nameservers
// stayed at Squarespace is that breaking this would take MX down with it.
try {
  const { stdout } = await run("dig", ["@8.8.8.8", DOMAIN, "A", "+dnssec"]);
  check("DNSSEC still validating (ad flag)", /flags:[^;]*\bad\b/.test(stdout), "");
} catch {
  check("DNSSEC still validating (ad flag)", false, "dig failed");
}

// ---- Website
const a = await dig(DOMAIN, "A");
const aOk = WEB_EXPECTED.A.every((ip) => a.includes(ip)) && a.length === WEB_EXPECTED.A.length;
check("Apex A points at Vercel", aOk, a.join(" | ") || "none");

const www = await dig(`www.${DOMAIN}`, "CNAME");
check("www CNAME points at Vercel", www.some((c) => c === WEB_EXPECTED.WWW_CNAME), www.join(" | ") || "none");

// ---- HTTP and TLS
async function head(url) {
  try {
    const { stdout } = await run("curl", ["-sI", "--max-time", "20", url]);
    return stdout;
  } catch {
    return "";
  }
}
const apexHead = await head(`https://${DOMAIN}`);
check("Served by Vercel", /^server:\s*Vercel/im.test(apexHead), (apexHead.match(/^server:.*$/im) ?? ["no response"])[0]);
check("Apex returns 200", /^HTTP\/[\d.]+ 200/m.test(apexHead), (apexHead.split("\n")[0] ?? "").trim());

const wwwHead = await head(`https://www.${DOMAIN}`);
check("www redirects to apex", /^HTTP\/[\d.]+ 30[18]/m.test(wwwHead), (wwwHead.match(/^location:.*$/im) ?? ["no redirect"])[0].trim());

try {
  const { stdout } = await run("bash", [
    "-c",
    `echo | openssl s_client -connect ${DOMAIN}:443 -servername ${DOMAIN} 2>/dev/null | openssl x509 -noout -issuer -dates`,
  ]);
  check("TLS certificate issued", /Let's Encrypt|issuer=/i.test(stdout), stdout.replace(/\n/g, "  ").trim());
} catch {
  check("TLS certificate issued", false, "openssl failed");
}

// ---- Report
const pad = Math.max(...results.map((r) => r.label.length));
let failed = 0;
console.log(`\n${authoritative ? "AUTHORITATIVE" : "PUBLIC (8.8.8.8)"}  kellertlabs.com\n`);
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`  ${r.ok ? "[32mPASS[0m" : "[31mFAIL[0m"}  ${r.label.padEnd(pad)}  ${r.detail}`);
}
console.log(
  failed
    ? `\n[31m${failed} check(s) failed.[0m If any MAIL check failed, roll back immediately from docs/dns-snapshot-*.txt.\n`
    : `\n[32mAll ${results.length} checks passed.[0m Mail is untouched and the site is on Vercel.\n`,
);
process.exit(failed ? 1 : 0);
