import type { Metadata } from "next";

import { LegalArticle, type LegalSection } from "@/components/legal";
import { COMPANY, getDoc } from "@/lib/legal";

const doc = getDoc("cookies");

export const metadata: Metadata = {
  title: doc.title,
  description: doc.summary,
};

const intro = [
  `This Cookie Policy explains how the ${COMPANY.name} website at ${COMPANY.websiteLabel} uses cookies and similar technologies. It is short, because the answer is short: this site sets no cookies. Read it together with our [[Privacy Policy]].`,
];

const keyPoints = [
  "Cookies are small files a website stores on your device.",
  "This site stores nothing on your device: no cookies, no local storage, no tracking pixels.",
  "Our performance analytics is cookieless and stores nothing on your device either. There is no advertising or cross-site tracking.",
  "Because there is nothing to consent to, there is no cookie banner.",
];

const sections: LegalSection[] = [
  {
    id: "what",
    heading: "What cookies are",
    blocks: [
      {
        p: `Cookies are small text files a website stores on your device. We also use the term for similar technologies such as local storage, pixels and software development kits. They let a site remember your actions and preferences, keep it secure, and understand how it is used.`,
      },
    ],
  },
  {
    id: "what-we-use",
    heading: "What this site uses",
    blocks: [
      {
        lead: "This site sets no cookies.",
        p: `We do not store cookies on your device, and we do not use local storage, tracking pixels, or advertising or cross-site tracking technologies. Because there is nothing to consent to, we do not show a cookie banner.`,
      },
      {
        p: `For performance measurement we use Vercel Speed Insights in a cookieless mode. It reports how fast pages load and stores nothing on your device, and it is switched off entirely while the camera demonstration is running. We do not use it to track you across other websites. Details are in our [[Privacy Policy]].`,
      },
      {
        p: `If we ever add a tool that stores data on your device or tracks you, we will update this policy first and, where the law requires it, ask for your consent before it runs.`,
      },
    ],
  },
  {
    id: "control",
    heading: "How to control cookies",
    blocks: [
      {
        p: `You do not need to do anything to avoid cookies on this site, because it sets none. More generally, most browsers let you see what is stored and block or delete cookies through their settings, and offer signals such as "Do Not Track" or "Global Privacy Control". Where the law requires us to honour such a signal, we will.`,
      },
    ],
  },
  {
    id: "changes-contact",
    heading: "Changes and contact",
    blocks: [
      {
        p: `We may update this Cookie Policy if the Site changes. The date at the top of this page shows when it was last updated. For any questions, contact us at ${COMPANY.contactEmail}, and see our [[Privacy Policy]] for how we handle information more generally.`,
      },
    ],
  },
];

export default function CookiesPage() {
  return <LegalArticle slug="cookies" intro={intro} keyPoints={keyPoints} sections={sections} />;
}
