import { LEGAL_DOCS, legalPath } from "@/lib/legal";
import { LIBRARY, bookYear } from "@/lib/library";
import {
  ABN,
  ACN,
  CONTACT_EMAIL,
  LEGAL_NAME,
  LOCATION,
  PRODUCTS,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
} from "@/lib/site";

/**
 * /index.md: the site as plain Markdown, for AI agents. The footer's "Are you
 * an AI agent?" link points here, the way darce.app's does (Kai, 2026-12-16:
 * "same as darce.app"). darce.app's /index.md is a Markdown copy of its home
 * page with a short front matter block, and this follows that shape.
 *
 * Every line is built from the same constants the pages print (lib/site.ts,
 * lib/legal.ts, lib/library.ts), so it cannot say anything the site does not.
 * Never write new claims here. Prerendered at build, no JavaScript.
 */
export const dynamic = "force-static";

const url = (path: string) => `${SITE_URL}${path}`;

function body(): string {
  const products = PRODUCTS.map((p) => {
    const words = [p.line, p.sub, `${p.status}.`].filter(Boolean).join(" ");
    return `- [${p.name}](${p.href}): ${words}`;
  });
  const books = LIBRARY.map((b) => `- ${b.title}, by ${b.author} (${bookYear(b)})`);
  const legal = LEGAL_DOCS.map((d) => `- [${d.title}](${url(legalPath(d.slug))}): ${d.summary}`);

  return [
    "---",
    `Title: ${SITE_NAME}`,
    `Canonical: ${SITE_URL}/`,
    "---",
    "",
    `# ${SITE_NAME}`,
    "",
    SITE_DESCRIPTION,
    "",
    "## Products",
    "",
    ...products,
    "",
    "## The Library",
    "",
    `The books Kai recommends, as they lie in [the pile on the home page](${SITE_URL}/#library).`,
    "",
    ...books,
    "",
    "## Pages",
    "",
    `- [Home](${SITE_URL}/)`,
    `- [Story](${url("/story")}): How Kellert Labs started, and what it makes.`,
    `- [Press Centre](${url("/press")}): The Kellert Labs monogram, how it is built, its colours, and the files to use it.`,
    `- [Legal](${url("/legal")})`,
    "",
    "## Legal",
    "",
    ...legal,
    "",
    "## Company",
    "",
    `- ${LEGAL_NAME}`,
    `- ACN ${ACN}, ABN ${ABN}`,
    `- ${LOCATION}`,
    `- Contact: [${CONTACT_EMAIL}](mailto:${CONTACT_EMAIL})`,
    "",
  ].join("\n");
}

export function GET() {
  return new Response(body(), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Robots-Tag": "noindex",
    },
  });
}
