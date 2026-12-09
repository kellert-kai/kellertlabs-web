import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

/**
 * Every public route.
 *
 * REWRITTEN 2026-08-31, and this reverses a stated position rather than
 * extending one. This file used to return exactly two entries and say that the
 * site "never grows an SEO surface": the six legal documents were reachable and
 * indexable through the hub but deliberately unlisted, because a one-page
 * brochure with a camera demo has no business pretending to be a content site.
 *
 * That reasoning was sound for a site that was one page. It is not a reason to
 * hide ten real pages. The split gave the register, the mission, the vision and
 * the studio their own addresses, and four research lines their own pages, and
 * a page worth writing is a page worth finding. What has NOT changed is the
 * thing the old rule was actually protecting: this site still has no blog, no
 * tag pages, no pagination and no content marketing, and it never gets them.
 * The surface is the work, not an index of the work.
 *
 * Two URLs, because there are two pages. The site was ten routes for a day and
 * became one page again on 2026-09-02: the sections are anchors, and an anchor
 * is not a URL a search engine should be sent to separately. The old
 * /privacy URL 308-redirects to /legal/privacy (see next.config.ts) and so is
 * not listed. /dev/* stays out: it is disallowed in robots.ts.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/story`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/brand`, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/legal`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
