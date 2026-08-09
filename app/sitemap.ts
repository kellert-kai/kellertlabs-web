import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

/** Two routes. This is not darce.app and it never grows an SEO surface. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
