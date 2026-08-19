import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

/**
 * The home page and the legal centre hub. This is not darce.app and it never
 * grows an SEO surface: the six legal documents are reachable and indexable via
 * the hub, but they are not each listed here. The old /privacy URL 308-redirects
 * to /legal/privacy (see next.config.ts), so it is not listed either.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/legal`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
