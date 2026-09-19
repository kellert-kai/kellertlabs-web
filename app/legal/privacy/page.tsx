import type { Metadata } from "next";

import { LegalArticle, type LegalSection } from "@/components/legal";
import { COMPANY, OPERATED_BY, getDoc } from "@/lib/legal";

const doc = getDoc("privacy");

export const metadata: Metadata = {
  title: doc.title,
  description: doc.summary,
};

const intro = [
  `This Privacy Policy explains what personal information ${COMPANY.name} handles when you visit ${COMPANY.websiteLabel}. The short version: this site collects almost nothing, because there is almost nothing here to collect it with.`,
  `We handle personal information in accordance with the Privacy Act 1988 (Cth) and the Australian Privacy Principles (APPs). "Personal information" means information or an opinion about an identified individual, or one who is reasonably identifiable.`,
];

const keyPoints = [
  "There is no account, no sign-up, no form, no newsletter and no contact database on this site.",
  "You don't have to take that on trust: a Content-Security-Policy header forbids the page from connecting anywhere but this site's own origin. Check it against your own browser's network panel.",
  "We use Vercel Speed Insights to measure page speed. It is first party, sets no cookies, and records how fast pages load rather than who you are.",
  "This site sets no cookies. See our Cookie Policy.",
];

const sections: LegalSection[] = [
  {
    id: "about",
    heading: "About this policy and who we are",
    blocks: [
      { p: OPERATED_BY },
      {
        // Honest about the small-business position, matching the reasoning the
        // original standalone /privacy page carried.
        p: `${COMPANY.legalName} is very likely under the Privacy Act's small-business threshold today, so the APPs may not strictly compel this page. We publish it anyway: this site makes public statements about how little it collects, and the Australian Consumer Law makes a statement like that enforceable whether or not the APPs apply. A privacy claim without a public record of what it means is the worst of both.`,
      },
      {
        p: `This policy covers this website only. The ${COMPANY.product} mobile app has its own, separate Privacy Policy at [[${COMPANY.productLabel}|${COMPANY.productLegalUrl}]].`,
      },
    ],
  },
  {
    id: "what-we-collect",
    heading: "The information we collect",
    blocks: [
      {
        lead: "Almost none.",
        p: `There is no account, no sign-up, no form, no newsletter and no contact database on this site. We do not ask for your name, email address or any other detail, and there is no field in which you could give one. We do not build a profile of you and we do not track you across other websites.`,
      },
      {
        p: `We use Vercel Speed Insights to measure how fast pages load. It is first party, sets no cookies, and records page-performance data rather than information about you. Its script, and the data it reports, are served from this site's own origin, so no third-party script watches you here.`,
      },
      {
        p: `Like almost every website, our hosting and content-delivery provider (Vercel) processes standard technical request data such as your IP address and browser type in order to serve pages and keep the Site secure. We do not combine that with anything else to identify you.`,
      },
      {
        callout:
          "You do not have to take that on trust. Every response from this site carries a Content-Security-Policy header reading connect-src 'self', which forbids the page from connecting to anything but this site's own origin. Open your browser's network panel and watch.",
        title: "You can verify this",
      },
    ],
  },
  {
    id: "cookies",
    heading: "Cookies",
    blocks: [{ p: `This site sets no cookies. For the detail, see our [[Cookie Policy]].` }],
  },
  {
    id: "disclosure",
    heading: "Who we share information with",
    blocks: [
      {
        lead: "We do not sell your personal information, and there is almost nothing to share.",
        p: `The only providers involved in running the Site are our hosting and content-delivery provider (Vercel) and its Speed Insights performance tool. We may also disclose information where we are required or authorised by law, or to protect safety or our legal rights. We do not disclose personal information for any other purpose.`,
      },
      {
        p: `The Site links out to ${COMPANY.productLabel} and to our pages on social platforms. Following one of those takes you to a service with its own privacy practices, and your browser tells it you came from ${COMPANY.websiteLabel}. Our Referrer-Policy header limits that to the site name and never the page you were on, and we pass nothing else.`,
      },
    ],
  },
  {
    id: "overseas",
    heading: "Overseas handling",
    blocks: [
      {
        p: `Our hosting and content-delivery provider operates a global network, so the technical request data described above may be processed on servers outside Australia. Where that happens, we rely on that provider's own safeguards.`,
      },
    ],
  },
  {
    id: "retention",
    heading: "How long we keep information",
    blocks: [
      {
        p: `We do not hold a store of personal information about visitors. Speed Insights performance data is retained by the provider for a limited period in an aggregated form. Standard server and request logs are kept only as long as needed to operate and secure the Site.`,
      },
    ],
  },
  {
    id: "security",
    heading: "How we protect information",
    blocks: [
      {
        p: `We take reasonable steps to protect the Site and any information handled through it, including serving the whole Site over an encrypted connection and keeping the amount of personal information involved as close to nothing as we can. The strongest protection here is structural: we keep no store of personal information about visitors, so there is almost nothing to lose.`,
      },
    ],
  },
  {
    id: "your-rights",
    heading: "Your rights and how to complain",
    blocks: [
      {
        lead: "Access, correction and enquiries.",
        p: `You can ask what personal information, if any, we hold about you, ask us to correct it, or raise any privacy concern, by emailing ${COMPANY.contactEmail}. We will respond within a reasonable time, usually within 30 days. Given how little we collect, in most cases the answer will be that we hold nothing that identifies you.`,
      },
      {
        p: `If you are not satisfied with how we handle a privacy issue, you can complain to the [[Office of the Australian Information Commissioner (OAIC)|https://www.oaic.gov.au]], which can be contacted at oaic.gov.au or on 1300 363 992.`,
      },
    ],
  },
  {
    id: "children",
    heading: "Children's privacy",
    blocks: [
      {
        p: `The Site is not directed at children, and because it collects no personal information it does not knowingly collect any from a child. If you believe a child has somehow provided us with personal information, contact us and we will take reasonable steps to deal with it.`,
      },
    ],
  },
  {
    id: "changes",
    heading: "Changes to this policy",
    blocks: [
      {
        p: `We may update this policy if the Site changes. The date at the top of this page shows when it was last updated. If we ever add anything that collects or stores your information, we will update this policy first, and ask for your consent where the law requires it.`,
      },
    ],
  },
  {
    id: "contact",
    heading: "Contact us",
    blocks: [
      {
        p: `Questions, requests or concerns about your privacy can be sent to ${COMPANY.contactEmail}, or by mail to ${COMPANY.legalName}, ${COMPANY.postalAddress}.`,
      },
    ],
  },
];

export default function PrivacyPage() {
  return <LegalArticle slug="privacy" intro={intro} keyPoints={keyPoints} sections={sections} />;
}
