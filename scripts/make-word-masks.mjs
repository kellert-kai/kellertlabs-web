#!/usr/bin/env node
/**
 * Bake dot-matrix bitmasks for the page's words, from the real face.
 *
 *   node scripts/make-word-masks.mjs            (dev or prod server on :3001)
 *
 * WHY A BAKE AND NOT CANVAS TEXT: canvas cannot render Archivo's expanded
 * `wdth` axis. Measured on the wordmark in 2026-09: the DOM at wdth 118 gave
 * 1399px for KELLERT where ctx.font gave 910px for every variant tried, so
 * canvas text would have been 13% narrow in the wrong axis with nothing
 * erroring. So the face is rendered in the DOM by the site's own
 * `.type-display-1` class, screenshotted over the DevTools protocol, and
 * thresholded into a grid that is committed to lib/words.ts. The runtime
 * needs no font and has no FOUT. The masks are FROZEN: changing a word or a
 * font axis means re-running this, not editing.
 *
 * WHY GLYPHS AND NOT WORDS. The first version thresholded each WORD on one
 * grid anchored at the word's left edge, and that cannot produce a clean
 * letter. A glyph's ink starts wherever the browser's shaping puts it, so two
 * instances of the same letter sit at different sub-cell offsets and threshold
 * differently: the two S's of OBSESSION came out visibly unalike, and stems
 * that should be a straight run of columns picked up a one cell jog wherever
 * the stroke edge landed near a boundary. So each DISTINCT CHARACTER is
 * rendered alone and sampled from its OWN ink left edge, and a word is a list
 * of placements of those bitmaps. Every S is then the same S by construction,
 * at bake time and again after the renderer coarsens.
 *
 * The two grid origins are deliberately different, and that is the whole
 * trick: COLUMNS are counted from each glyph's own ink edge, so a letter is
 * reproducible; ROWS are counted from one datum shared by every glyph, so the
 * letters keep a common cap line and baseline. Letter positions within a word
 * are then rounded to whole cells, which costs at most half a cell of
 * tracking (a fraction of a pixel on screen) and buys a word that sits square
 * on the grid it is drawn with.
 *
 * Grid: ROWS rows of cap height, DOUBLE what is ever displayed, because the
 * renderer coarsens in whole steps to keep a cell above 2.4px and averaging
 * down from a high resolution master is what resolves the curves
 * symmetrically at every step it can pick.
 */

import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { WORDS } from "../lib/site.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const URL = process.env.MASK_URL ?? "http://localhost:3001/";
const CHROME =
  process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ROWS = 88;
/**
 * Big, because the threshold is an area measurement and its precision is the
 * number of pixels in a cell. At 900px a cell is about 7.3px square, some 53
 * samples; the first bake ran at 480px, about 15 samples, and a stroke edge
 * near half coverage could fall either way from one row to the next. Raising
 * this is most of why the strokes come out straight.
 */
const FONT_PX = 900;
/** Slack around a probe's box, since ink overhangs it at negative tracking. */
const PAD = 160;
/** Ink share of a cell's area for it to light. Half is the neutral threshold. */
const COVERAGE = 0.5;
const VIEW_W = 7600;
const VIEW_H = 1500;
const debugPort = 9344;

const chrome = spawn(CHROME, [
  "--headless=new",
  `--remote-debugging-port=${debugPort}`,
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--no-default-browser-check",
  `--user-data-dir=/tmp/kl-mask-profile-${debugPort}`,
  "about:blank",
]);
chrome.stderr.on("data", () => {});

let nextId = 1;
const pending = new Map();
function send(ws, method, params = {}, sessionId) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}
async function debuggerUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
      const json = await res.json();
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Chrome debugging port never opened");
}

/** Pack a 0/1 grid row-major, LSB first, as base64. Mirrors lib/wordmark.ts. */
function pack(cells) {
  const bytes = Buffer.alloc(Math.ceil(cells.length / 8));
  for (let i = 0; i < cells.length; i++) if (cells[i]) bytes[i >> 3] |= 1 << (i & 7);
  return bytes.toString("base64");
}

const CHARS = [...new Set(WORDS.join("").toUpperCase())].sort();
const glyphShots = new Map();
const wordShots = new Map();

try {
  const ws = new WebSocket(await debuggerUrl());
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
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
  // Wide enough for the longest word at FONT_PX with room to spare. A clip
  // that runs past the viewport is silently truncated, and a truncated capture
  // bakes a squashed mask: at 560px in a 3000px viewport all three words came
  // back the same width. The assertion in shoot() is the real guard.
  await send(ws, "Emulation.setDeviceMetricsOverride",
    { width: VIEW_W, height: VIEW_H, deviceScaleFactor: 1, mobile: false }, sessionId);
  await send(ws, "Page.navigate", { url: URL }, sessionId);
  await new Promise((r) => setTimeout(r, 2500));

  /**
   * Render one string in the site's own display class, white on a black
   * backdrop that covers the whole clip, and return the greyscale pixels plus
   * where the probe's own box sits inside them. Going through the DOM rather
   * than measuring glyphs directly is the entire reason this script exists.
   */
  const shoot = async (text, perChar = false) => {
    const { result } = await send(ws, "Runtime.evaluate", {
      expression: `(async () => {
        await document.fonts.ready;
        document.querySelectorAll('.mask-probe').forEach(e => e.remove());
        const bd = document.createElement('div');
        bd.className = 'mask-probe';
        bd.style.cssText = 'position:fixed;inset:0;z-index:99998;background:#000';
        document.body.appendChild(bd);
        const s = document.createElement('span');
        s.className = 'type-display-1 mask-probe';
        s.textContent = ${JSON.stringify(text)};
        s.style.cssText = 'position:fixed;left:${PAD + 40}px;top:${PAD + 40}px;z-index:99999;font-size:${FONT_PX}px;line-height:1;white-space:nowrap;color:#fff;padding:0;margin:0';
        document.body.appendChild(s);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const r = s.getBoundingClientRect();
        let chars = null;
        if (${perChar}) {
          // A Range over one character reports where the shaper put its pen,
          // kerning and tracking included, without disturbing the layout.
          const t = s.firstChild;
          chars = [];
          for (let i = 0; i < t.length; i++) {
            const g = document.createRange();
            g.setStart(t, i);
            g.setEnd(t, i + 1);
            chars.push(g.getBoundingClientRect().left - r.left);
          }
        }
        return { x: r.left, y: r.top, w: r.width, h: r.height, chars, font: getComputedStyle(s).fontFamily };
      })()`,
      awaitPromise: true,
      returnByValue: true,
    }, sessionId);
    const box = result.value;
    if (!/Archivo/i.test(box.font)) {
      throw new Error(`Resolved font is "${box.font}", not Archivo: is the site up at ${URL}?`);
    }
    const clip = {
      x: box.x - PAD,
      y: box.y - PAD,
      width: Math.ceil(box.w) + PAD * 2,
      height: Math.ceil(box.h) + PAD * 2,
      scale: 1,
    };
    if (clip.x + clip.width > VIEW_W || clip.y + clip.height > VIEW_H) {
      throw new Error(
        `"${text}" needs a ${Math.ceil(clip.x + clip.width)}x${Math.ceil(clip.y + clip.height)} ` +
          `viewport at ${FONT_PX}px and this one is ${VIEW_W}x${VIEW_H}. Raise VIEW_W/VIEW_H.`,
      );
    }
    const { data } = await send(ws, "Page.captureScreenshot", { format: "png", clip }, sessionId);
    const { data: grey, info } = await sharp(Buffer.from(data, "base64"))
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (info.width < clip.width - 2) {
      throw new Error(`Captured ${info.width}px of a ${clip.width}px clip for "${text}".`);
    }
    // Tight bounding box of the ink, and the probe box's origin inside the
    // capture, which is the datum every measurement below is relative to.
    let minX = info.width, maxX = -1, minY = info.height, maxY = -1;
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        if (grey[y * info.width + x] > 127) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) throw new Error(`No ink captured for "${text}".`);
    return {
      grey, w: info.width, h: info.height, chars: box.chars,
      ox: box.x - clip.x, oy: box.y - clip.y,
      minX, maxX, minY, maxY,
    };
  };

  for (const ch of CHARS) glyphShots.set(ch, await shoot(ch));
  for (const word of WORDS) wordShots.set(word, await shoot(word.toUpperCase(), true));
  ws.close();
} finally {
  chrome.kill();
}

/*
  The shared row datum. Every glyph is rendered in an identical line box, so a
  glyph's ink top measured from that box is directly comparable across glyphs:
  the round letters overshoot the cap line and the baseline, the flat ones do
  not, and the band from the highest ink to the lowest is the cap height the
  page shows. ROWS rows of it gives the cell.
*/
const top = Math.min(...CHARS.map((c) => glyphShots.get(c).minY - glyphShots.get(c).oy));
const bottom = Math.max(...CHARS.map((c) => glyphShots.get(c).maxY - glyphShots.get(c).oy));
const cell = (bottom - top + 1) / ROWS;

/**
 * Area-threshold a rectangle of a capture onto a grid of `cell` squares, with
 * square corners.
 *
 * Area alone rounds off every right angle, and Archivo's terminals are sharp
 * right angles (measured on the 900px capture: the E's arm ends in a clean
 * vertical edge, no flare, no rounding). A cell that straddles the end of an
 * arm AND the cap line holds fx * fy of ink, so it goes dark when each edge
 * on its own would have rounded in, and the arm's first row came out a cell
 * shorter than the rest: E rows 0, 34 and 85, the I, L, M, N, P and T at the
 * cap line or the baseline, and the flat cut of the C's lower terminal. The
 * dual, a blank corner rectangle inside a lit cell, fills an inside corner.
 * So where the ink (or the blank) in a cell is one exact rectangle sitting in
 * a corner of it, at least half the cell each way, and both of its free
 * edges run on straight for half a cell outside it, the two edges round
 * independently, as they do everywhere else along the stroke. A curve never
 * produces an exact rectangle that runs straight both ways, so O, S and V
 * bake identically; the renderer makes the same decision when it coarsens.
 */
function sample(shot, x0, y0, cols, rows) {
  const cells = new Uint8Array(cols * rows);
  const run = Math.max(3, Math.ceil(cell / 2));
  const inkAt = (x, y) => x >= 0 && y >= 0 && x < shot.w && y < shot.h && shot.grey[y * shot.w + x] > 127;
  // Is box `b` (pixel bounds, end exclusive) one exact rectangle of `want`
  // pixels, in a corner of the cell X0..X1, Y0..Y1, with free edges that run
  // on straight outside it? Ties go to the ink, as in the coverage test.
  const corner = (b, amount, want, X0, X1, Y0, Y1) => {
    const w = b[1] - b[0], h = b[3] - b[2], W = X1 - X0, H = Y1 - Y0;
    if (!amount || amount !== w * h || w >= W || h >= H) return false;
    if (want ? w * 2 < W || h * 2 < H : w * 2 <= W || h * 2 <= H) return false;
    const left = b[0] === X0, top = b[2] === Y0;
    if (left === (b[1] === X1) || top === (b[3] === Y1)) return false;
    const inC = left ? b[1] - 1 : b[0], outC = left ? b[1] : b[0] - 1;
    const inR = top ? b[3] - 1 : b[2], outR = top ? b[3] : b[2] - 1;
    for (let k = 0; k < run; k++) {
      const y = top ? Y0 - 1 - k : Y1 + k;
      if (inkAt(inC, y) !== want || inkAt(outC, y) === want) return false;
      const x = left ? X0 - 1 - k : X1 + k;
      if (inkAt(x, inR) !== want || inkAt(x, outR) === want) return false;
    }
    return true;
  };
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let on = 0, n = 0;
      const bi = [Infinity, -Infinity, Infinity, -Infinity];
      const bv = [Infinity, -Infinity, Infinity, -Infinity];
      const yA = y0 + gy * cell, yB = y0 + (gy + 1) * cell;
      const xA = x0 + gx * cell, xB = x0 + (gx + 1) * cell;
      const X0 = Math.floor(xA), X1 = Math.min(shot.w, Math.ceil(xB));
      const Y0 = Math.floor(yA), Y1 = Math.min(shot.h, Math.ceil(yB));
      for (let y = Y0; y < Y1; y++) {
        for (let x = X0; x < X1; x++) {
          n++;
          const b = inkAt(x, y) ? bi : bv;
          if (b === bi) on++;
          b[0] = Math.min(b[0], x);
          b[1] = Math.max(b[1], x + 1);
          b[2] = Math.min(b[2], y);
          b[3] = Math.max(b[3], y + 1);
        }
      }
      let lit = n > 0 && on / n >= COVERAGE;
      if (n && !lit) lit = corner(bi, on, true, X0, X1, Y0, Y1);
      else if (lit) lit = !corner(bv, n - on, false, X0, X1, Y0, Y1);
      cells[gy * cols + gx] = lit ? 1 : 0;
    }
  }
  return cells;
}

// Each glyph, sampled from its own ink left edge and the shared row datum,
// then trimmed to the rows it actually occupies.
const glyphs = CHARS.map((char) => {
  const s = glyphShots.get(char);
  const cols = Math.max(1, Math.round((s.maxX - s.minX + 1) / cell));
  const full = sample(s, s.minX, s.oy + top, cols, ROWS);
  let r0 = 0, r1 = ROWS - 1;
  while (r0 < ROWS && !full.subarray(r0 * cols, (r0 + 1) * cols).some(Boolean)) r0++;
  while (r1 > r0 && !full.subarray(r1 * cols, (r1 + 1) * cols).some(Boolean)) r1--;
  const rows = r1 - r0 + 1;
  return { char, cols, row0: r0, rows, cells: full.subarray(r0 * cols, (r1 + 1) * cols) };
});
const index = new Map(glyphs.map((g, i) => [g.char, i]));

/*
  Where each letter sits. The word is rendered only to be measured. Its ink
  cannot be segmented into letters, because the face is set at -0.035em and
  neighbours touch: MOTIVATION came back as 8 runs of ink, not 10. So the pen
  position of each character is read from the DOM with a Range, and the glyph's
  own left side bearing, measured on the isolated render, turns that into where
  its ink starts. The result is checked against the ink that IS unambiguous,
  the word's outer edges.
*/
const results = [];
for (const word of WORDS) {
  const upper = word.toUpperCase();
  const s = wordShots.get(word);
  const bearing = (ch) => {
    const g = glyphShots.get(ch);
    return g.minX - g.ox;
  };
  const inkAt = [...upper].map((ch, i) => s.ox + s.chars[i] + bearing(ch));
  const first = inkAt[0];
  const last = inkAt[upper.length - 1] + glyphs[index.get(upper[upper.length - 1])].cols * cell;
  if (Math.abs(first - s.minX) > cell || Math.abs(last - (s.maxX + 1)) > cell) {
    throw new Error(
      `"${upper}" derived ink spans ${first.toFixed(1)}..${last.toFixed(1)} but the capture's ` +
        `ink spans ${s.minX}..${s.maxX + 1}. The pen positions and the bearings disagree.`,
    );
  }
  const place = [...upper].map((ch, i) => ({
    g: index.get(ch),
    col: Math.round((inkAt[i] - first) / cell),
  }));
  // Assemble the word once here, so `cols` and the ink count are measured
  // from the same placements the renderer will use rather than asserted.
  let cols = 0;
  const grid = new Set();
  for (const p of place) {
    const g = glyphs[p.g];
    cols = Math.max(cols, p.col + g.cols);
    for (let r = 0; r < g.rows; r++) {
      for (let c = 0; c < g.cols; c++) {
        if (g.cells[r * g.cols + c]) grid.add((g.row0 + r) * 100000 + p.col + c);
      }
    }
  }
  const em = +((s.maxX - s.minX + 1) / FONT_PX).toFixed(3);
  results.push({ word, cols, rows: ROWS, ink: grid.size, em, place });

  // ASCII proof, because a PNG preview once displayed inverted and cost an
  // hour, and because two letters that differ are visible here and nowhere
  // else until it is on the page.
  const preview = [];
  for (let gy = 0; gy < ROWS; gy += 4) {
    let line = "";
    for (let gx = 0; gx < cols; gx += 2) line += grid.has(gy * 100000 + gx) ? "#" : ".";
    preview.push(line);
  }
  console.log(`${upper}: ${cols}x${ROWS}, ${grid.size} ink cells, ${em}em\n${preview.join("\n")}\n`);
}

console.log(
  `glyphs: ${glyphs.map((g) => `${g.char} ${g.cols}x${g.rows}@${g.row0}`).join(", ")}\n` +
    `cell ${cell.toFixed(3)}px at ${FONT_PX}px, about ${Math.round(cell * cell)} samples per cell`,
);

const out = `/**
 * The page's words as dot-matrix bitmasks. GENERATED by
 * scripts/make-word-masks.mjs from the site's own \`.type-display-1\` face;
 * do not edit by hand, re-run the script. See that file for why the face is
 * baked rather than drawn as canvas text (canvas cannot render Archivo's
 * expanded width axis), and why it is baked one GLYPH at a time.
 *
 * A word is a list of placements of shared glyph bitmaps, not a bitmap of its
 * own, so every instance of a letter is the same letter. Columns in a glyph
 * are counted from its own ink left edge; \`row0\` is counted from one datum
 * shared by every glyph, so the letters keep a common cap line. Placement
 * columns are whole cells of the ${ROWS} row master grid.
 *
 * \`bits\` is row-major, LSB first, base64.
 */

export type Glyph = {
  char: string;
  cols: number;
  /** First master row this glyph's ink occupies, on the shared row grid. */
  row0: number;
  rows: number;
  bits: string;
};

/** One letter of a word: which glyph, and its left edge in master columns. */
export type Placement = { g: number; col: number };

export type WordMask = {
  word: string;
  cols: number;
  rows: number;
  /** Ink cells, for the record. */
  ink: number;
  /** Measured width in em of the display face, for the type-scale notes. */
  em: number;
  place: Placement[];
};

/** Rows of the master grid, double what is ever displayed. */
export const GRID_ROWS = ${ROWS};

export const GLYPHS: Glyph[] = ${JSON.stringify(
  glyphs.map((g) => ({ char: g.char, cols: g.cols, row0: g.row0, rows: g.rows, bits: pack(g.cells) })),
  null,
  2,
)};

export const WORD_MASKS: WordMask[] = ${JSON.stringify(results, null, 2)};

/** Unpack to one byte per cell, row-major. */
export function unpackGlyph(g: Glyph): Uint8Array {
  const bytes = Uint8Array.from(atob(g.bits), (c) => c.charCodeAt(0));
  const out = new Uint8Array(g.cols * g.rows);
  for (let i = 0; i < out.length; i++) out[i] = (bytes[i >> 3] >> (i & 7)) & 1;
  return out;
}
`;
writeFileSync(join(ROOT, "lib/words.ts"), out);
console.log(`wrote lib/words.ts: ${results.map((r) => `${r.word} ${r.cols}x${r.rows}`).join(", ")}`);
