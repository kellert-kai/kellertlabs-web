import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the Turbopack workspace root to THIS repo. Next infers the root by
  // searching upward for a lockfile; a stray ~/package-lock.json once made it
  // pick the home directory, and `next dev` then watched all of ~ and crashed
  // the machine at ~70GB RAM (2026-08-06, see ../../DARCE/web/next.config.ts).
  // ~ is clean today. This is three lines of permanent insurance against a bug
  // that has already cost one machine crash. Do not remove.
  turbopack: { root: __dirname },

  images: { formats: ["image/avif", "image/webp"] },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          // LOAD-BEARING. The default Permissions-Policy allowlist for `camera`
          // is already `self`, so omitting this header entirely also works. But
          // the widely copy-pasted hardening value `camera=()` makes
          // getUserMedia() reject with NotAllowedError, which is
          // indistinguishable from the user clicking Block. Do not "tidy" this
          // line into `camera=()`.
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()",
          },
        ],
      },
      {
        // Self-hosted MediaPipe wasm + model weights, versioned by path, so an
        // immutable year-long cache is safe. Repeat visits pay zero bytes.
        source: "/pose/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },

  async redirects() {
    return [
      // The privacy policy moved under the legal centre when the other five
      // documents were added. Keep the old standalone URL working: it is the
      // one legal path that was public and may be linked or bookmarked.
      {
        source: "/privacy",
        destination: "/legal/privacy",
        permanent: true,
      },
      // kellertlabs.com is canonical. The www -> apex redirect is configured at
      // the Vercel edge (Settings -> Domains), which is faster than doing it
      // here because it never invokes the app. This rule only covers the Vercel
      // production alias, so search engines never see two indexable hosts.
      {
        source: "/:path*",
        has: [{ type: "host", value: "kellertlabs-web.vercel.app" }],
        destination: "https://kellertlabs.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
