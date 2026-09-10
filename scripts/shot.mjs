#!/usr/bin/env node
/**
 * Full-page screenshots via the Chrome DevTools Protocol.
 *
 * Why this exists: the in-app preview harness cannot verify this page. Its tab
 * reports itself hidden with innerWidth 0, so requestAnimationFrame loops park
 * themselves (correctly), IntersectionObserver never fires at all (a plain
 * 0px-margin observer on a visible element returns no callback), and every
 * scroll-revealed section screenshots at opacity 0. Chrome's `--screenshot`
 * flag only captures the viewport, and enlarging the window to fake a full page
 * makes `min-h-svh` the size of the window, which pushes the whole document
 * down and captures nothing.
 *
 * CDP solves all of it: a real viewport, a real render, real observers, and
 * `captureBeyondViewport` for the whole document in one image.
 *
 *   node scripts/shot.mjs --url http://localhost:3001/ --out shot.png
 *   node scripts/shot.mjs --w 390 --h 844 --out mobile.png
 *   node scripts/shot.mjs --reduced-motion --out reduced.png
 *   node scripts/shot.mjs --clip 0,2000,1440,900 --out crop.png
 *   node scripts/shot.mjs --dpr 2 --out retina.png
 */

import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const CHROME =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const args = Object.fromEntries(
  process.argv.slice(2).flatMap((a, i, all) =>
    a.startsWith("--") ? [[a.slice(2), all[i + 1]?.startsWith("--") ? true : all[i + 1]]] : [],
  ),
);

const url = args.url ?? "http://localhost:3001/";
const width = Number(args.w ?? 1440);
const height = Number(args.h ?? 900);
const out = args.out ?? ".impeccable/review/desktop.png";
const settle = Number(args.settle ?? 2500);
/* The canvas work snaps its dots to device pixels, so 1x and 2x are genuinely
   different pictures and Kai reads the page on a retina screen. */
const dpr = Number(args.dpr ?? 1);
const port = 9222 + Math.floor(Number(args.port ?? 0));

let nextId = 1;
const pending = new Map();

function send(ws, method, params = {}, sessionId) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

const chrome = spawn(CHROME, [
  "--headless=new",
  `--remote-debugging-port=${port}`,
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--no-default-browser-check",
  // Profile scoped to the debug port so parallel invocations (agents, sweeps)
  // do not fight over one profile lock and die with "debugging port never
  // opened". Same-port runs still reuse a profile, which is fine because the
  // cache is disabled below.
  `--user-data-dir=/tmp/kl-shot-profile-${port}`,
  // --camera wires Chrome's synthetic capture device and auto-grants the
  // permission prompt, which is the only way to exercise the whole camera path
  // (consent, getUserMedia, wasm, model streaming, landmarker creation, the
  // inference loop) without a physical webcam and a human. The fake device
  // emits a rolling test pattern, so no POSE is found in it: this proves the
  // machinery runs and stays quiet, not that detection is accurate.
  ...(args.camera
    ? ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
    : []),
  "about:blank",
]);
chrome.stderr.on("data", () => {});

/** Chrome takes a moment to open the debugging port. */
async function debuggerUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      const json = await res.json();
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Chrome debugging port never opened");
}

try {
  const ws = new WebSocket(await debuggerUrl());
  await new Promise((r) => (ws.onopen = r));

  // Page errors are printed, always. A screenshot of a page that threw during
  // mount looks like a design problem and gets debugged as one.
  const pageErrors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params.exceptionDetails;
      pageErrors.push(d.exception?.description ?? d.text);
    }
    if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
      pageErrors.push(msg.params.entry.text);
    }
    // console.error too, not only thrown exceptions. React reports a hydration
    // mismatch as a throw in a production build but as a plain console.error in
    // development, so watching exceptions alone made the friendlier of the two
    // reports the invisible one. That is backwards: dev is where it is cheap
    // to fix.
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      pageErrors.push(
        msg.params.args.map((a) => a.description ?? a.value ?? "").join(" ").trim(),
      );
    }
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
  };

  const { targetId } = await send(ws, "Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send(ws, "Target.attachToTarget", { targetId, flatten: true });

  await send(ws, "Page.enable", {}, sessionId);
  await send(ws, "Runtime.enable", {}, sessionId);
  await send(ws, "Log.enable", {}, sessionId);

  // The Chrome profile is reused across runs, so its HTTP cache is not empty.
  // Verifying a production deploy against it once returned the Squarespace
  // parking page this domain used to serve, long after DNS had moved and while
  // curl from the same machine was getting Vercel. A screenshot tool that can
  // show you the previous owner of a domain is worse than no screenshot tool.
  await send(ws, "Network.enable", {}, sessionId);
  await send(ws, "Network.setCacheDisabled", { cacheDisabled: true }, sessionId);
  await send(ws, "Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: dpr, mobile: width < 768 }, sessionId);

  if (args["reduced-motion"]) {
    await send(ws, "Emulation.setEmulatedMedia",
      { features: [{ name: "prefers-reduced-motion", value: "reduce" }] }, sessionId);
  }

  await send(ws, "Page.navigate", { url }, sessionId);
  await new Promise((r) => setTimeout(r, settle));

  // Force every reveal to its settled end state before capturing.
  //
  // Reveals are gated on IntersectionObserver, so a full-page capture of a page
  // that was never scrolled shows most of the document at opacity 0. Walking
  // the page with window.scrollTo does not fix that either: Lenis owns the
  // scroll position and writes its own value back every frame, so direct
  // scrolling is reverted before the observers can fire.
  //
  // Injecting the end state is both simpler and more honest for a design
  // review. It is exactly the same declaration the noscript block and the
  // reduced-motion block already ship, so it shows the page as a reader sees it
  // after scrolling, not a state invented for the screenshot. Pass
  // --no-settle to capture the pristine unrevealed state instead.
  if (!args["no-settle"]) {
    await send(ws, "Runtime.evaluate", {
      expression: `(() => {
        const s = document.createElement('style');
        s.textContent = '.reveal,.mask-line{opacity:1!important;transform:none!important;clip-path:none!important;transition:none!important}.ledger-line{transform:scaleX(1)!important;transition:none!important}';
        document.head.appendChild(s);
      })()`,
    }, sessionId);
    await new Promise((r) => setTimeout(r, 300));
  }

  // --eval "<expression>" prints a value from the real page instead of, or as
  // well as, capturing. The in-app preview harness cannot be trusted for this:
  // it reports innerWidth 0 and never fires IntersectionObserver, so anything
  // gated on layout or visibility reads as broken there whether it is or not.
  if (args.eval) {
    const { result } = await send(ws, "Runtime.evaluate", {
      expression: String(args.eval),
      returnByValue: true,
      awaitPromise: true,
    }, sessionId);
    console.log(typeof result.value === "string" ? result.value : JSON.stringify(result.value, null, 1));
  }

  // --at <y> scrolls to a document offset and captures the VIEWPORT there,
  // which is the only way to photograph a pinned section.
  //
  // Everything else here captures beyond the viewport, so the clip rectangle is
  // in document space and the page is rendered as though it were never
  // scrolled. A `position: sticky` element then photographs at its natural
  // offset, unpinned, which is precisely the state a pinned chapter is not in
  // when the reader sees it. The page now has two of those (the register rail
  // and the vision sequence), so a tool that cannot show them is a tool that
  // cannot review the page.
  //
  // Lenis owns the scroll position and writes its own value back every frame,
  // so a bare scrollTo is reverted before the capture. Its instance is not
  // exported, but it animates the NATIVE scroll, which means stopping the wheel
  // and setting scrollTop, then waiting for it to settle, lands where asked.
  const params = { format: "png", captureBeyondViewport: true };
  if (args.at !== undefined) {
    const y = Number(args.at);
    await send(ws, "Runtime.evaluate", {
      expression: `(async () => {
        window.scrollTo(0, ${y});
        // Two frames for Lenis to notice, then settle, then confirm.
        for (let i = 0; i < 60; i++) {
          await new Promise((r) => requestAnimationFrame(r));
          if (Math.abs(window.scrollY - ${y}) < 2) break;
          window.scrollTo(0, ${y});
        }
        await new Promise((r) => setTimeout(r, 400));
        return Math.round(window.scrollY);
      })()`,
      returnByValue: true,
      awaitPromise: true,
    }, sessionId);
    params.captureBeyondViewport = false;
  } else if (args.clip) {
    const [x, y, w, h] = String(args.clip).split(",").map(Number);
    params.clip = { x, y, width: w, height: h, scale: 1 };
    params.captureBeyondViewport = true;
  }
  const { data } = await send(ws, "Page.captureScreenshot", params, sessionId);

  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(data, "base64"));
  console.log(`${out}  ${width}x${height}${args["reduced-motion"] ? "  reduced-motion" : ""}`);
  if (pageErrors.length) {
    console.error(`\n${pageErrors.length} page error(s):`);
    for (const e of [...new Set(pageErrors)]) console.error(`  ${e.split("\n")[0]}`);
  }

  ws.close();
} finally {
  chrome.kill();
}
