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
          // No camera on this site since 2026-09-09, so every capability is off.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          // Only connect-src, on purpose: a full policy would have to enumerate
          // Next's inline styles and scripts and fails silently toward a broken
          // page, while this one fails toward a blocked request. 'self' covers
          // Speed Insights, which posts to /_vercel/speed-insights on this
          // origin. Kept from the camera era, when it stopped a third-party
          // telemetry call baked into MediaPipe; it still costs nothing.
          { key: "Content-Security-Policy", value: "connect-src 'self'" },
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
      // The Brand kit page became the Press Centre (Kai, 2026-12-16). Only the
      // page moved: the kit's zip stays at /brand/kellert-labs-brand-kit.zip,
      // so this matches /brand exactly and nothing under it.
      {
        source: "/brand",
        destination: "/press",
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
