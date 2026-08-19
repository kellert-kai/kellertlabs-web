import type { Metadata } from "next";

import { LegalArticle, type LegalSection } from "@/components/legal";
import { COMPANY, OPERATED_BY, getDoc } from "@/lib/legal";

const doc = getDoc("eula");

export const metadata: Metadata = {
  title: doc.title,
  description: doc.summary,
};

const intro = [
  `${COMPANY.name}'s software is licensed to you, not sold. This page explains that in two parts: the software that runs on this website, and the ${COMPANY.product} mobile app, which is a separate product governed by its own End User Licence Agreement.`,
  `This document forms part of our [[Terms of Use]].`,
];

const keyPoints = [
  "We license our software to you for personal use. We don't sell it or transfer ownership of it.",
  "Don't copy, redistribute or reverse engineer it.",
  `The ${COMPANY.product} app has its own EULA at ${COMPANY.productLabel}, including the Apple App Store and Google Play requirements. If you use the app, that agreement governs it.`,
];

const sections: LegalSection[] = [
  {
    id: "parties",
    heading: "Who this Licence is with",
    blocks: [{ p: OPERATED_BY }],
  },
  {
    id: "website-software",
    heading: "The website software",
    blocks: [
      {
        p: `The ${COMPANY.websiteLabel} website, including its code and the pose model and other components it loads and runs in your browser, is licensed, not sold. Subject to your compliance with our [[Terms of Use]] and [[Acceptable Use Policy]], we grant you a limited, personal, non-exclusive, non-transferable, non-sublicensable and revocable licence to load and run this software in your browser for the sole purpose of using the Site as intended. We and our licensors keep all rights not expressly granted.`,
      },
      {
        p: `Except to the extent the law does not allow this restriction, you must not: copy, modify, adapt, translate or create derivative works of the software; reverse engineer, decompile or disassemble it or try to derive its source; extract, redistribute, sublicense or sell it; remove or alter any proprietary notices; or use it to build or train a competing product or model.`,
      },
    ],
  },
  {
    id: "the-app",
    heading: "The DARCE mobile app",
    blocks: [
      {
        lead: "The app is a separate product with its own agreement.",
        p: `Your download, installation and use of the ${COMPANY.product} mobile application is governed by the ${COMPANY.product} End User Licence Agreement at [[${COMPANY.productEulaUrl}|${COMPANY.productEulaUrl}]], together with the ${COMPANY.product} Terms of Service and Privacy Policy at [[${COMPANY.productLabel}|${COMPANY.productLegalUrl}]]. That EULA includes the licence grant for the app, the restrictions on its use, and the additional terms required by the Apple App Store and Google Play. If you use the app, please read it there. Nothing on this page replaces or overrides it.`,
      },
    ],
  },
  {
    id: "disclaimers-liability",
    heading: "Disclaimers, liability and governing law",
    blocks: [
      {
        p: `To the extent permitted by law, the website software is provided "as is", and the disclaimers, the Australian Consumer Law protections, and the limitation of liability in our [[Terms of Use]] apply equally to it and are incorporated here. Please also read our [[Disclaimer & Risk]].`,
      },
      {
        p: `This Licence is governed by the laws of ${COMPANY.governingLaw}, consistent with our [[Terms of Use]]. Questions about this Licence can be sent to ${COMPANY.contactEmail}.`,
      },
    ],
  },
];

export default function EulaPage() {
  return <LegalArticle slug="eula" intro={intro} keyPoints={keyPoints} sections={sections} />;
}
