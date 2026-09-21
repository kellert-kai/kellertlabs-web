/**
 * Bakes the Library's cover images into public/library/<slug>.avif.
 *
 * Sources: files in scripts/cover-sources/, high resolution flat scans (1400px
 * and up) of the editions Kai owns, from retailer listings matched to the
 * covers he sent, and one of his own photos (Awaken the Giant Within).
 * Not Open Library: its large images are about 330px wide, which is blurry
 * on a retina screen. The three
 * $100M covers are the same designs as Kai's copies from later printings
 * (different sales badges): the exact printings are not online as flat
 * scans, so a scan of his own copies would be the upgrade. Nothing is cropped: each cover keeps its own
 * proportions at 640px wide, twice the largest it is drawn on the shelf so
 * it stays sharp on a 2x screen, and its pixel size is written to
 * lib/covers.json, which the 3D book reads to shape itself. (Until
 * 2026-09-19 every cover was cropped to one 330 x 500 frame, which cut the
 * edges off the squarer ones and was blurry on a retina screen.)
 *
 * Colour AVIF: the covers are real objects shown in their real colour
 * (DESIGN.md, Colour), and AVIF is about half WebP's bytes. Re-run after
 * changing the list in lib/library.ts:
 *
 *   node scripts/make-covers.mjs
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const COVERS = [
  { slug: "steve-jobs", file: "steve-jobs.jpg" },
  { slug: "elon-musk", file: "elon-musk.jpg" },
  { slug: "cant-hurt-me", file: "cant-hurt-me.jpg" },
  { slug: "awaken-the-giant-within", file: "awaken-the-giant-within.webp" },
  { slug: "the-art-of-war", file: "the-art-of-war.jpg" },
  { slug: "rich-dad-poor-dad", file: "rich-dad-poor-dad.jpg" },
  { slug: "100m-offers", file: "100m-offers.jpg" },
  { slug: "100m-leads", file: "100m-leads.jpg", trim: true },
  { slug: "100m-money-models", file: "100m-money-models.jpg" },
  { slug: "shoe-dog", file: "shoe-dog.jpg" },
  { slug: "the-snowball", file: "the-snowball.jpg" },
  { slug: "sell-like-crazy", file: "sell-like-crazy.jpg" },
  { slug: "meditations", file: "meditations.jpg" },
];

const OUT = join(import.meta.dirname, "..", "public", "library");
mkdirSync(OUT, { recursive: true });

const sizes = {};
for (const cover of COVERS) {
  const { slug } = cover;
  const input = readFileSync(join(import.meta.dirname, "cover-sources", cover.file));
  // `trim` cuts a thin white border some retailer scans carry. Never on by
  // default: it would eat into a cover that is itself white (Steve Jobs).
  const base = cover.trim ? sharp(await sharp(input).trim({ threshold: 20 }).toBuffer()) : sharp(input);
  const frame = base.resize({ width: 640 });
  const info = await frame.clone().avif({ quality: 50, effort: 6 }).toFile(join(OUT, `${slug}.avif`));
  sizes[slug] = { width: info.width, height: info.height };
  console.log(`${slug}.avif  ${(info.size / 1024).toFixed(1)} KB  ${info.width}x${info.height}`);
}
writeFileSync(
  join(import.meta.dirname, "..", "lib", "covers.json"),
  JSON.stringify(sizes, null, 2) + "\n",
);
