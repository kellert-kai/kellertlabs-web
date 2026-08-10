import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vercel CLI build output. We deploy via git push, never the CLI, but this
    // costs nothing and prevents a confusing lint failure if anyone ever runs it.
    ".vercel/**",
    // Static assets, including MediaPipe's Emscripten glue, which is generated
    // code copied in by scripts/sync-pose-assets.mjs. Linting it produced 749
    // findings about variables in a compiled wasm loader.
    "public/**",
  ]),
  // The pose model is ~9MB of wasm + weights. It must never reach the initial
  // bundle: the entire premise of this page is that it costs zero bytes until
  // the visitor asks for it. The only sanctioned import is the `await import()`
  // inside lib/pose/engine.ts, which carries an explicit eslint-disable and a
  // comment. `scripts/assert-no-mediapipe-in-entry.mjs` is the second guard and
  // catches what this one cannot (transitive pulls).
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@mediapipe/*"],
              message:
                "MediaPipe must only be loaded via `await import()` inside lib/pose/engine.ts. A static import here ships several MB on first load.",
            },
          ],
        },
      ],
    },
  },
]);

export default eslintConfig;
