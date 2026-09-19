/**
 * Central source of truth for the Kellert Labs legal centre.
 *
 * ⚠️  NOT LEGAL ADVICE. These documents are a comprehensive starting template
 *     tailored to Kellert Labs Pty Ltd (a research studio operated from
 *     Australia, whose public site at kellertlabs.com is one informational page
 *     that makes no sale and has no accounts, no forms and no camera).
 *     Review them with a qualified Australian lawyer and replace every value
 *     tagged `TODO` before relying on them.
 *
 * Design note: the product's own terms live at darce.app/legal. This centre
 * governs the STUDIO and THIS WEBSITE. Where a document touches the DARCE app,
 * it defers to that product's terms rather than restating (and risking
 * contradicting) them. Keep it that way — one source of truth per product.
 *
 * To add a document: add an entry to LEGAL_DOCS, then create
 * app/legal/<slug>/page.tsx. The hub, footer cross-links and related lists
 * update automatically.
 */

import { ACN, CONTACT_EMAIL, LEGAL_NAME, PRODUCT } from "@/lib/site";

export const COMPANY = {
  /** The studio brand and the legal entity are the same name here. */
  name: "Kellert Labs",
  legalName: LEGAL_NAME, // "Kellert Labs Pty Ltd"
  entityType: "proprietary limited company",
  acn: ACN, // Australian Company Number (ASIC)
  abn: "90 701 212 213", // the ACN with the standard two digit company prefix,
                         // issued 21 August 2026. Same entity as darce.app,
                         // whose lib/legal.ts carries the same value.

  contactEmail: CONTACT_EMAIL, // "kai@kellertlabs.com"

  // Location / governing law.
  city: "Sunshine Coast",
  state: "Queensland",
  country: "Australia",
  governingLaw: "the State of Queensland, Australia",
  // TODO: a registered street or postal address is required to be reachable
  //       under the Privacy Act and Australian Consumer Law.
  postalAddress: "Sunshine Coast, Queensland, Australia",

  websiteUrl: "https://kellertlabs.com",
  websiteLabel: "kellertlabs.com",

  // The one product, governed by its own terms off-site.
  product: PRODUCT.name, // "DARCE"
  productLabel: "darce.app",
  productLegalUrl: "https://darce.app/legal",
  productEulaUrl: "https://darce.app/legal/eula",
} as const;

/**
 * Effective / last-updated date shown on every document. FIXED, not build-time:
 * a legal document that appears to change on every deploy reads as unmaintained.
 * Update both values by hand when the CONTENT of a document actually changes.
 */
export const EFFECTIVE_DATE = "18 September 2026";
/** Same date, machine-readable — keep in sync. Drives <time dateTime>. */
export const EFFECTIVE_DATE_ISO = "2026-09-18";
/** The site stamps dates with dots (19.08.2026). Derived so it cannot drift. */
export const EFFECTIVE_DATE_DOT = EFFECTIVE_DATE_ISO.split("-").reverse().join(".");

export type LegalDoc = {
  slug: string;
  /** Full document title (page <h1> and <title>). */
  title: string;
  /** Compact label for the hub and cross-link lists. */
  shortTitle: string;
  /** One-line summary used on the /legal hub and as the meta description. */
  summary: string;
};

/**
 * The order here drives the /legal hub, cross-links and related lists.
 * Same six titles as the DARCE product centre, scoped here to the studio and
 * this website.
 */
export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: "terms",
    title: "Terms of Use",
    shortTitle: "Terms of Use",
    summary:
      "The terms on which you may use the kellertlabs.com website, and your rights under Australian law.",
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    shortTitle: "Privacy Policy",
    summary:
      "What little information this site collects, what it does not, and your rights under Australian privacy law. There is no account, no form and no cookie here.",
  },
  {
    slug: "disclaimer",
    title: "Disclaimer & Risk",
    shortTitle: "Disclaimer & Risk",
    summary:
      "What we publish is research and general information, not professional, medical or coaching advice. Movement and training carry risk you take on yourself.",
  },
  {
    slug: "acceptable-use",
    title: "Acceptable Use Policy",
    shortTitle: "Acceptable Use",
    summary:
      "The rules for using this website: no attacking, scraping or misusing it, and how to report a problem or a vulnerability.",
  },
  {
    slug: "cookies",
    title: "Cookie Policy",
    shortTitle: "Cookies",
    summary:
      "This website sets no cookies and stores nothing on your device. This is the short document that says so.",
  },
  {
    slug: "eula",
    title: "App Licence (EULA)",
    shortTitle: "App Licence (EULA)",
    summary:
      "Our software is licensed, not sold. The DARCE mobile app is governed by its own End User Licence Agreement at darce.app.",
  },
];

/** Prefer the ABN once it is filled in; until then the ACN identifies the company. */
export const ABN_DISPLAY = COMPANY.abn.startsWith("TODO")
  ? `ACN ${COMPANY.acn}`
  : `ABN ${COMPANY.abn}`;

/**
 * The location as it reads in prose. "Sunshine Coast" takes "on the", not "in",
 * so the preposition lives here rather than being assembled from COMPANY.city.
 */
export const BASED_IN = `based on the ${COMPANY.city}, ${COMPANY.state}, ${COMPANY.country}`;

/** Standard one-line identification of the operating entity, reused across documents. */
export const OPERATED_BY = `${COMPANY.name} ("${COMPANY.name}", "we", "us" or "our") is ${COMPANY.legalName}, a ${COMPANY.entityType} ${BASED_IN} (${ABN_DISPLAY}). This website is published by us at ${COMPANY.websiteLabel}.`;

export const legalPath = (slug: string) => `/legal/${slug}`;

export function getDoc(slug: string): LegalDoc {
  const doc = LEGAL_DOCS.find((d) => d.slug === slug);
  if (!doc) throw new Error(`Unknown legal doc slug: ${slug}`);
  return doc;
}

/** All docs except the given slug — used for "related documents" cross-links. */
export function otherDocs(slug: string): LegalDoc[] {
  return LEGAL_DOCS.filter((d) => d.slug !== slug);
}
