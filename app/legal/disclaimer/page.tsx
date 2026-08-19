import type { Metadata } from "next";

import { LegalArticle, type LegalSection } from "@/components/legal";
import { COMPANY, getDoc } from "@/lib/legal";

const doc = getDoc("disclaimer");

export const metadata: Metadata = {
  title: doc.title,
  description: doc.summary,
};

const intro = [
  `${COMPANY.name} is a research studio. What we publish on this site is research and general information about human performance, and a demonstration of our work. It is not professional, medical, or coaching advice, and it is not a substitute for a qualified professional who can assess you in person.`,
  `This Disclaimer forms part of our [[Terms of Use]]. Please read it before you rely on anything on this site.`,
];

const keyPoints = [
  "What we publish is general information and early research, not advice tailored to you.",
  "The movement demonstration is an approximation running in your browser, not a clinical measurement or a diagnosis.",
  "Some of the research positions on this site describe work that is not yet built. They are claims, not products.",
  "Movement and training carry risk. If you act on anything here, you do so at your own risk, under proper supervision.",
  "Nothing here removes rights you can't legally waive, including under the Australian Consumer Law.",
];

const sections: LegalSection[] = [
  {
    id: "what-this-is",
    heading: "What this site is, and is not",
    blocks: [
      {
        p: `This site describes what ${COMPANY.name} works on and shows a live demonstration of movement measurement in the browser. It is published for general information. It is not medical, health, rehabilitation, coaching, training, professional or safety advice, and using it does not create any professional relationship between you and us.`,
      },
      {
        callout:
          "If you have a health concern, an injury, or a question about whether an activity is safe for you, speak to a qualified professional. Do not use this site as a reason to delay seeking that advice.",
        title: "Please read",
      },
    ],
  },
  {
    id: "research-claims",
    heading: "Research positions are claims, not products",
    blocks: [
      {
        p: `This site states research positions, and several of them describe work that is early, in progress, or not yet built. We label them as such on purpose. They are statements of intent and lines of enquiry, not promises, specifications, or products you can buy or rely on today. Forward-looking statements may not come to pass, and we may change direction at any time.`,
      },
      {
        p: `Where the site refers to results, measurements or capabilities, treat them as illustrative of the research rather than as guarantees of performance in your own case.`,
      },
    ],
  },
  {
    id: "demo-limits",
    heading: "The demonstration has limits",
    blocks: [
      {
        p: `The movement demonstration uses an automated pose model running on your device. It estimates the position of points on your body from a camera image. Like any such system it can be inaccurate, especially in poor lighting, at awkward angles, with loose clothing, or with more than one person in frame.`,
      },
      {
        lead: "It is not a diagnostic tool.",
        p: `The demonstration does not assess your health, technique, fitness or injury risk, and it is not a measurement you should rely on for any decision about your body. It is there to show what our work looks like.`,
      },
    ],
  },
  {
    id: "not-medical",
    heading: "Not medical or health advice",
    blocks: [
      {
        p: `Nothing on this site is intended to diagnose, treat, cure or prevent any condition, and nothing here should be taken as medical or health advice. Before you begin or change any physical activity or training, you should consult a qualified medical professional, particularly if you have or may have an injury or a medical condition, or if you are pregnant.`,
      },
      {
        callout:
          "This site is not a monitoring, safety or emergency service. In an emergency, call 000 (in Australia) or your local emergency number immediately.",
        title: "In an emergency",
      },
    ],
  },
  {
    id: "training-risk",
    heading: "Movement and training carry risk",
    blocks: [
      {
        p: `Physical training, and combat sports in particular, are demanding activities that carry an inherent risk of injury. If you take up, change, or perform any physical activity because of something you saw on this site, you do so at your own risk. You are responsible for training within your limits, under appropriate qualified supervision, in a safe environment, and for stopping if you are injured, in pain or unwell.`,
      },
      {
        p: `We do not operate any gym or academy, employ any coach, or take part in your training, and we are not responsible for the acts or omissions of any coach, instructor, training partner, gym, venue or event.`,
      },
    ],
  },
  {
    id: "no-results",
    heading: "No guarantee of results",
    blocks: [
      {
        p: `We do not promise any particular outcome. Improvement in skill, fitness or performance depends on many factors outside our control, including your effort, coaching, recovery and consistency. Anything on this site that reads as an example is not a guarantee that you will achieve a similar result.`,
      },
    ],
  },
  {
    id: "the-product",
    heading: "The DARCE app has its own disclaimer",
    blocks: [
      {
        p: `If you use the ${COMPANY.product} mobile app, that product carries its own, fuller Disclaimer and Assumption of Risk tailored to combat-sports training, at [[${COMPANY.productLabel}|${COMPANY.productLegalUrl}]]. That document governs your use of the app.`,
      },
    ],
  },
  {
    id: "your-rights",
    heading: "What this does not affect",
    blocks: [
      {
        lead: "Your legal rights survive this Disclaimer.",
        p: `Nothing in this Disclaimer excludes, restricts or modifies any right or remedy, or any guarantee, warranty or other term, that the law says cannot be excluded, restricted or modified, including the consumer guarantees under the Australian Consumer Law and any liability for death or personal injury to the extent the law does not allow it to be excluded. To the extent the law permits us to limit our liability, it is limited as set out in our [[Terms of Use]].`,
      },
    ],
  },
  {
    id: "terms-link",
    heading: "Relationship to our Terms",
    blocks: [
      {
        p: `This Disclaimer is part of our [[Terms of Use]] and should be read with them and our [[Privacy Policy]]. If anything here is unclear, contact us at ${COMPANY.contactEmail} before relying on the site.`,
      },
    ],
  },
];

export default function DisclaimerPage() {
  return (
    <LegalArticle slug="disclaimer" intro={intro} keyPoints={keyPoints} sections={sections} />
  );
}
