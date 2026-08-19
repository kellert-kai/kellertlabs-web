import type { Metadata } from "next";

import { LegalArticle, type LegalSection } from "@/components/legal";
import { COMPANY, getDoc } from "@/lib/legal";

const doc = getDoc("acceptable-use");

export const metadata: Metadata = {
  title: doc.title,
  description: doc.summary,
};

const intro = [
  `This Acceptable Use Policy sets out the rules for using the ${COMPANY.name} website at ${COMPANY.websiteLabel}. It is part of our [[Terms of Use]] and applies to everyone who visits the Site.`,
  `The Site has no accounts and no way to upload or post content, so these rules are about conduct and about not attacking the Site itself.`,
];

const keyPoints = [
  "Read it, share it, link to it. That is what the Site is for.",
  "Don't hack, scrape, overload, probe or reverse engineer the Site.",
  "Don't use the Site for anything unlawful, or to infringe our rights or anyone else's.",
  "Found a security issue? Tell us, and give us a chance to fix it before disclosing it.",
];

const sections: LegalSection[] = [
  {
    id: "permitted",
    heading: "What you may do",
    blocks: [
      {
        p: `You may access and view the Site for your own information, run the optional movement demonstration, and link to or share the Site's pages. That is the whole intended use.`,
      },
    ],
  },
  {
    id: "prohibited-conduct",
    heading: "Things you must not do",
    blocks: [
      { p: `You must not:` },
      {
        list: [
          "use the Site for any unlawful, fraudulent or harmful purpose;",
          "impersonate any person or misrepresent your affiliation with any person;",
          "infringe our intellectual property or that of others, or remove or alter any proprietary notice;",
          "use the Site, or anything it loads, to build or train a competing product or model; or",
          "encourage or help anyone else to do any of the above.",
        ],
      },
    ],
  },
  {
    id: "technical",
    heading: "Technical and security limits",
    blocks: [
      { p: `You must not:` },
      {
        list: [
          "reverse engineer, decompile or disassemble any part of the Site, including the pose model it loads, except where the law expressly allows it;",
          "scrape, crawl, harvest or use bots or automated means to access the Site beyond what we expressly permit or what robots.txt allows;",
          "circumvent, disable or interfere with security features, rate limits or access controls;",
          "probe, scan or penetration-test the Site or its infrastructure without our prior written permission; or",
          "overload, disrupt or impair the Site or the infrastructure it runs on, including by denial-of-service attacks.",
        ],
      },
    ],
  },
  {
    id: "security-disclosure",
    heading: "Reporting a security issue",
    blocks: [
      {
        p: `If you are a security researcher and believe you have found a vulnerability, please report it responsibly to ${COMPANY.contactEmail} with enough detail for us to reproduce it, and give us a reasonable chance to fix it before you disclose it publicly. We appreciate good-faith reports and will not pursue researchers who act in good faith and within this policy.`,
      },
    ],
  },
  {
    id: "enforcement",
    heading: "Enforcement",
    blocks: [
      {
        p: `Where we reasonably believe these rules have been broken, we may, with or without notice, block or limit access from an address or network, take technical measures to protect the Site, and report conduct to our providers or to law-enforcement or other authorities. We are not liable for action taken in good faith to enforce this policy or to comply with the law. Enforcement under this policy is in addition to our other rights under the [[Terms of Use]] and at law.`,
      },
    ],
  },
  {
    id: "changes-contact",
    heading: "Changes and contact",
    blocks: [
      {
        p: `We may update this policy as the Site changes. The date at the top of this page shows when it was last updated. Questions can be sent to ${COMPANY.contactEmail}.`,
      },
    ],
  },
];

export default function AcceptableUsePage() {
  return (
    <LegalArticle
      slug="acceptable-use"
      intro={intro}
      keyPoints={keyPoints}
      sections={sections}
    />
  );
}
