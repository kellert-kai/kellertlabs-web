#!/usr/bin/env node
/**
 * Puts the pose engine's assets where the browser can fetch them from OUR origin.
 *
 * Everything is self-hosted, never CDN-loaded. Four reasons, in order of how
 * much they matter here:
 *
 *   1. The site publishes "nothing leaves your device". That is trivially
 *      checkable when the network panel shows only kellertlabs.com, and
 *      unprovable when half the bytes come from jsdelivr.
 *   2. It pins the exact version. jsDelivr @latest has broken before, and the
 *      wasm folder has gone missing from it (mediapipe#5647).
 *   3. A third-party outage cannot take out the hero.
 *   4. connect-src stays 'self', so the CSP stays simple.
 *
 * Two different strategies, on purpose:
 *
 *   wasm  -> COPIED from node_modules at build time, not committed. It is 34MB
 *            across three variants, the npm package and the lockfile are the
 *            same trust root as every other dependency, and committing 34MB of
 *            binaries to keep a copy of something npm already pins is waste.
 *   model -> COMMITTED. It has no npm source, so the alternative is a build-time
 *            fetch from storage.googleapis.com, which makes every deploy depend
 *            on Google being up. 5.8MB once in git buys a build that always works.
 *
 * Runs automatically via the `prebuild` npm hook.
 */

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Read by path, not by package specifier: the package's `exports` map does not
// expose ./package.json, so require("@mediapipe/tasks-vision/package.json")
// throws ERR_PACKAGE_PATH_NOT_EXPORTED.
const pkgPath = join(process.cwd(), "node_modules/@mediapipe/tasks-vision/package.json");
const version = JSON.parse(readFileSync(pkgPath, "utf8")).version;

const src = join(process.cwd(), "node_modules/@mediapipe/tasks-vision/wasm");
const outDir = join(process.cwd(), "public/pose", version);
const wasmOut = join(outDir, "wasm");
const modelOut = join(outDir, "models");
const MODEL = "pose_landmarker_lite.task";

if (!existsSync(src)) {
  console.error(
    "\nMediaPipe wasm not found at node_modules/@mediapipe/tasks-vision/wasm\n" +
      "Run `npm install` first.\n",
  );
  process.exit(1);
}

mkdirSync(wasmOut, { recursive: true });
cpSync(src, wasmOut, { recursive: true });

const mb = (n) => `${(n / 1_048_576).toFixed(1)} MB`;
const total = readdirSync(wasmOut).reduce((sum, f) => sum + statSync(join(wasmOut, f)).size, 0);
console.log(`pose assets: wasm ${version}, ${readdirSync(wasmOut).length} files, ${mb(total)}`);

// The model is committed, so this is an assertion rather than a fetch. Failing
// the build here is correct: a deployment whose hero silently 404s its model is
// worse than one that does not deploy.
const modelPath = join(modelOut, MODEL);
if (!existsSync(modelPath)) {
  console.error(
    `\nMissing committed model: public/pose/${version}/models/${MODEL}\n\n` +
      `Download it once and commit it:\n` +
      `  mkdir -p public/pose/${version}/models\n` +
      `  curl -L -o public/pose/${version}/models/${MODEL} \\\n` +
      `    https://storage.googleapis.com/mediapipe-models/pose_landmarker/` +
      `pose_landmarker_lite/float16/latest/${MODEL}\n`,
  );
  process.exit(1);
}
console.log(`pose assets: model ${MODEL}, ${mb(statSync(modelPath).size)}`);
