import type { Metadata } from "next";

import { LegalArticle, type LegalSection } from "@/components/legal";
import { COMPANY, OPERATED_BY, getDoc } from "@/lib/legal";

const doc = getDoc("terms");

export const metadata: Metadata = {
  title: doc.title,
  description: doc.summary,
};

const intro = [
  `These Terms of Use ("Terms") govern your access to and use of the ${COMPANY.name} website at ${COMPANY.websiteLabel}, including the movement demonstration on the home page (together, the "Site").`,
  `Please read them together with our [[Privacy Policy]], [[Disclaimer & Risk]], [[Acceptable Use Policy]] and [[Cookie Policy]], which form part of these Terms. By using the Site you agree to be bound by them. If you do not agree, do not use the Site.`,
];

const keyPoints = [
  "This site is a research studio's public page. There is nothing to buy, no account to create, and no form to fill in.",
  "The camera demonstration is optional and runs entirely in your browser. See our Privacy Policy.",
  "You may read and share the Site. You may not attack it, scrape it, or reverse engineer it.",
  `The ${COMPANY.product} mobile app is a separate product with its own terms at ${COMPANY.productLabel}.`,
  "Nothing in these Terms removes rights you have under the Australian Consumer Law.",
];

const sections: LegalSection[] = [
  {
    id: "about",
    heading: "About these Terms and who we are",
    blocks: [
      { p: OPERATED_BY },
      {
        p: `These Terms, and the policies referred to in them, are the entire agreement between you and us about the Site. If there is any inconsistency between these Terms and another of our policies, these Terms prevail to the extent of the inconsistency, unless the other policy says otherwise.`,
      },
      {
        lead: "This is an informational site.",
        p: `The Site exists to describe our research and our work. It does not sell anything, create accounts, take payments, run a waitlist, or collect your details. Where the Site links out to a product or service, that product or service has its own terms.`,
      },
    ],
  },
  {
    id: "the-product",
    heading: "The DARCE app is separate",
    blocks: [
      {
        p: `${COMPANY.name} builds ${COMPANY.product}, a mobile application. ${COMPANY.product} is a separate product with its own Terms of Service, Privacy Policy and End User Licence Agreement, published at [[${COMPANY.productLabel}|${COMPANY.productLegalUrl}]]. These Terms cover only this website. If you use the ${COMPANY.product} app, that product's terms govern your use of it. See also our [[App Licence (EULA)]].`,
      },
    ],
  },
  {
    id: "use-of-site",
    heading: "Using the Site",
    blocks: [
      {
        p: `We grant you a limited, personal, non-exclusive, non-transferable and revocable permission to access and view the Site for your own information, while you comply with these Terms. You may link to the Site and share its pages.`,
      },
      {
        p: `You must use the Site lawfully and in line with our [[Acceptable Use Policy]]. Among other things, you must not misuse, attack, overload, scrape or reverse engineer the Site, or use it in a way that could damage, disable or impair it or interfere with anyone else's use of it.`,
      },
      {
        p: `We may change, suspend or withdraw all or part of the Site at any time without notice. We do not guarantee that the Site, or any part of it, will always be available or uninterrupted.`,
      },
    ],
  },
  {
    id: "camera",
    heading: "The movement demonstration",
    blocks: [
      {
        lead: "It is optional and it runs on your device.",
        p: `The home page can mirror your movement using your device's camera. It never starts on its own: it requires you to press a button and then grant your browser's camera permission. While it runs, a pose model executes inside your browser tab. The video is never uploaded, recorded, or sent anywhere. What the demonstration does, and how you can verify it, is set out in our [[Privacy Policy]].`,
      },
      {
        p: `The demonstration is provided to show what our work looks like, not to measure, diagnose, or advise you. Its output is approximate. Please read our [[Disclaimer & Risk]] before you rely on anything it shows.`,
      },
    ],
  },
  {
    id: "our-ip",
    heading: "Our intellectual property",
    blocks: [
      {
        p: `The Site, including its software, code, design, text, graphics, the pose models and other components it loads, and the "${COMPANY.name}" and "${COMPANY.product}" names and marks, is owned by us or our licensors and is protected by law. The permission in these Terms to view the Site does not transfer any of those rights to you.`,
      },
      {
        p: `Except as these Terms allow, or as the law does not permit us to restrict, you must not copy, modify, distribute, sell, licence, publish, or create derivative works from any part of the Site, and you must not remove or alter any proprietary notices.`,
      },
    ],
  },
  {
    id: "third-parties",
    heading: "Third-party links and services",
    blocks: [
      {
        p: `The Site is served by third-party infrastructure and may link to third-party sites such as [[${COMPANY.productLabel}|${COMPANY.websiteUrl}]]. We do not control those third parties, and their terms and privacy practices apply to your use of them. We are not responsible for third-party sites or content, and a link is not an endorsement.`,
      },
    ],
  },
  {
    id: "no-advice",
    heading: "Research and general information only",
    blocks: [
      {
        lead: "What we publish is not advice.",
        p: `The Site describes research positions, some of which are early or not yet built, and general information about human performance. It is not medical, health, coaching, professional or safety advice, and it is not a substitute for advice from a qualified professional. You are responsible for how you use anything on the Site. Full details are in our [[Disclaimer & Risk]], which forms part of these Terms.`,
      },
    ],
  },
  {
    id: "consumer-law",
    heading: "Your rights under the Australian Consumer Law",
    blocks: [
      {
        lead: "Nothing in these Terms excludes the Australian Consumer Law.",
        p: `Where the Australian Consumer Law (ACL) applies, our services come with guarantees that cannot be excluded under it. Nothing in these Terms excludes, restricts or modifies any right or remedy, or any guarantee, warranty or other term, that the law says cannot be excluded, restricted or modified.`,
      },
      {
        p: `To the extent the law allows us to limit our liability for breach of such a guarantee, our liability is limited, at our option, to supplying the relevant services again or paying the cost of having them supplied again.`,
      },
    ],
  },
  {
    id: "disclaimers",
    heading: "Disclaimers",
    blocks: [
      {
        p: `Subject to the section above on the Australian Consumer Law and to the extent permitted by law, the Site is provided "as is" and "as available", and we make no warranties of any kind, whether express or implied, including as to accuracy, reliability, fitness for a particular purpose, availability, or security, or that the Site or its output will be error-free or uninterrupted.`,
      },
      {
        p: `We do not warrant that anything the movement demonstration shows is correct or suitable for you, and we are not responsible for decisions you make based on the Site. Please read our [[Disclaimer & Risk]].`,
      },
    ],
  },
  {
    id: "liability",
    heading: "Limitation of liability",
    blocks: [
      {
        lead: "This section does not exclude rights you cannot lawfully waive.",
        p: `Nothing in these Terms limits liability that cannot be limited by law, including under the Australian Consumer Law, or for death or personal injury caused by our negligence, fraud, or fraudulent misrepresentation.`,
      },
      {
        p: `Subject to that, and to the maximum extent permitted by law, we are not liable for any indirect, incidental, special, consequential or punitive loss, or for any loss of profits, revenue, data, goodwill or anticipated savings, arising out of or in connection with your use of, or inability to use, the Site, or your reliance on anything on it. Because the Site is provided free and for information only, this limit is a reasonable allocation of risk between us.`,
      },
    ],
  },
  {
    id: "changes",
    heading: "Changes to these Terms",
    blocks: [
      {
        p: `We may update these Terms from time to time, for example to reflect changes to the Site or the law. The date at the top of this page shows when these Terms were last updated. Changes take effect when posted. By continuing to use the Site after a change takes effect, you accept the updated Terms.`,
      },
    ],
  },
  {
    id: "governing-law",
    heading: "Governing law and disputes",
    blocks: [
      {
        p: `These Terms are governed by the laws of ${COMPANY.governingLaw}. You and we submit to the non-exclusive jurisdiction of the courts of ${COMPANY.state} and the courts that hear appeals from them. Nothing in this section affects rights you have, or protections you enjoy, under the consumer laws of the place where you live.`,
      },
      {
        lead: "Let's try to sort it out first.",
        p: `If you have a problem, please contact us at ${COMPANY.contactEmail} before taking formal action. We will try to resolve disputes informally and in good faith.`,
      },
    ],
  },
  {
    id: "general",
    heading: "General",
    blocks: [
      {
        p: `If any part of these Terms is found to be unenforceable, the rest continues to apply. Our failure to enforce a right is not a waiver of it. You may not transfer your rights under these Terms without our consent; we may transfer ours, for example as part of a sale of our business. These Terms do not create any agency, partnership or employment relationship between us.`,
      },
      {
        p: `Contact: ${COMPANY.legalName}, ${COMPANY.contactEmail}, ${COMPANY.postalAddress}.`,
      },
    ],
  },
];

export default function TermsPage() {
  return <LegalArticle slug="terms" intro={intro} keyPoints={keyPoints} sections={sections} />;
}
