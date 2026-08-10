/**
 * The public register.
 *
 * Four research lines, each with a status, a position, a literal inventory of
 * what exists including the word "nothing", and a falsifier.
 *
 * The format is the point. Presented as capability blocks in confident present
 * tense, three of these four are fake credentials, and the audience this site
 * is built for spots that in about four seconds. Publishing what would prove
 * each line wrong converts the absence of evidence into the demonstration.
 *
 * Rules for adding a line, from PRODUCT.md: never a logo wall, never a
 * testimonial, never a fabricated metric, and never a row that cannot state
 * what would close it. If you cannot write the falsifier, the line is not ready
 * to be on the page.
 */

export type RegisterStatus = "OPEN" | "RUNNING" | "SHIPPING";

export type RegisterLine = {
  id: string;
  domain: string;
  status: RegisterStatus;
  opened: string;
  /** The interrogative. This is the section's headline. */
  question: string;
  /**
   * The claim that could turn out to be wrong, in one sentence. The only part
   * of the position visible before the reader opens the fold, so it has to
   * carry the argument on its own. Not mono: a claim is not a measurement.
   */
  positionLead: string;
  /** What follows from the claim. Behind the disclosure, and never a restatement of the lead. */
  position: string;
  /** Literal inventory. "Nothing" is an allowed and frequently correct answer. */
  exists: string;
  /** What would close the line. */
  falsifier: string;
};

export const REGISTER: RegisterLine[] = [
  {
    id: "health",
    domain: "Health",
    status: "OPEN",
    opened: "2026.08.08",
    question: "Can a camera tell a body that is recovering from a body that is breaking down?",
    positionLead: "Chronic load changes how a body moves before it becomes a symptom.",
    position: "A limp is a late signal. The compensations that precede it are not.",
    exists: "Nothing. No code, no dataset, no pilot.",
    falsifier:
      "Ordinary day to day variation in a healthy person swamps the injury signal, and the two cannot be separated without lab hardware.",
  },
  {
    id: "fitness",
    domain: "Fitness",
    status: "OPEN",
    opened: "2026.08.08",
    question: "What is a rep actually worth?",
    positionLead: "A rep count is the least informative thing a set records.",
    position: "The useful number is which rep the form went, and by how much.",
    exists:
      "One weekend prototype that counted squats and was wrong about a third of the time. Not released, and not close.",
    falsifier:
      "An athlete reads the output and changes nothing about the next session. Interesting is not the bar. Actionable is.",
  },
  {
    id: "engineering",
    domain: "Engineering",
    status: "RUNNING",
    opened: "2026.08.08",
    question: "How much of this runs on the device already in the room?",
    positionLead: "Every measurement runs with no server, no account and no upload.",
    position:
      "Not because it is cheaper, but because a body is not a thing people should have to send anywhere.",
    // Rendered live from the engine driving the hero, not from this string.
    exists: "The figure at the top of this page, running in your browser.",
    falsifier:
      "On device accuracy sits far enough below server accuracy that the result stops being actionable, and the privacy position costs the athlete the answer.",
  },
  {
    id: "mma",
    domain: "MMA",
    status: "SHIPPING",
    opened: "2026.05.04",
    question: "Can a camera see what a coach sees?",
    positionLead: "Combat sport is the hardest case and the shortest feedback loop.",
    position: "Solve movement here and the easier domains are downhill.",
    exists: "DARCE. Shipping October 2026.",
    falsifier:
      "Athletes read one analysis and never open a second, because what it tells them is something they already knew.",
  },
];

export const SHIPPING_COUNT = REGISTER.filter((l) => l.status === "SHIPPING").length;
