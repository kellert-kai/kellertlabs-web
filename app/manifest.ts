import type { MetadataRoute } from "next";

import { SITE_NAME } from "@/lib/site";

/** Home-screen icons: the KL monogram on its dark tile (kl-brand-assets/favicon). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    start_url: "/",
    display: "browser",
    background_color: "#08090A",
    theme_color: "#08090A",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
