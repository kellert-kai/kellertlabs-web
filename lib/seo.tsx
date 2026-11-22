import { ACN, CONTACT_EMAIL, LEGAL_NAME, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * Structured data. Rendered through one component so escaping is uniform.
 *
 * schema.org has no `acn` property, so the Australian company number is modelled
 * as an `identifier` PropertyValue, which is the documented pattern for
 * jurisdiction-specific registration numbers.
 */
export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        legalName: LEGAL_NAME,
        url: SITE_URL,
        // The KL monogram on its dark tile, square, as search engines want it.
        logo: `${SITE_URL}/icon-512.png`,
        email: CONTACT_EMAIL,
        // "its home page", not "this page": this is Organization-level structured
        // data rendered into every route by the root layout. See app/layout.tsx.
        description: SITE_DESCRIPTION,
        foundingDate: "2026-08-08",
        identifier: [{ "@type": "PropertyValue", propertyID: "ACN", value: ACN }],
        address: { "@type": "PostalAddress", addressCountry: "AU" },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        inLanguage: "en-AU",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
    ],
  };
}

export function JsonLd() {
  return (
    <script
      type="application/ld+json"
      // Serialised once, server side. `<` is escaped so a future string value
      // can never close the script tag early.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(organizationSchema()).replace(/</g, "\\u003c"),
      }}
    />
  );
}
