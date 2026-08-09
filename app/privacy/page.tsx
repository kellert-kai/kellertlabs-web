import type { Metadata } from "next";

import { LedgerRule } from "@/components/motion";
import { ACN, CONTACT_EMAIL, LEGAL_NAME, RECORD_REVISED } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What the camera on kellertlabs.com does and does not do. Nothing leaves your device.",
  alternates: { canonical: "/privacy" },
};

/**
 * Short, plain, dated.
 *
 * Kellert Labs Pty Ltd is very likely under the Privacy Act's small business
 * threshold today, so APP 1.3 does not compel this page. It exists anyway for a
 * reason that does bite regardless: the site publishes "nothing leaves your
 * device", and Australian Consumer Law s 18 makes that statement enforceable
 * whether or not the APPs apply. A privacy claim without a public record of
 * what it means is the worst of both.
 */
export default function Privacy() {
  return (
    <main id="main" className="mx-auto max-w-[1512px] px-[clamp(20px,4.5vw,88px)] pt-32">
      <LedgerRule fact={`Revised ${RECORD_REVISED.replace(/-/g, ".")}`} />

      <h1 className="type-display-2 mt-[clamp(24px,4vh,56px)] max-w-[16ch] text-chalk">
        What the camera does
      </h1>

      <div className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-12">
        <Block term="The camera">
          <p className="type-body">
            The figure on the home page can mirror your movement. That is entirely
            optional, it never starts on its own, and it requires you to press a button and
            then grant your browser&rsquo;s camera permission.
          </p>
          <p className="type-body mt-4">
            While it runs, a pose model executes inside your browser tab and finds thirty
            three points on your body. The video is never uploaded, never recorded, never
            written to disk, and never sent anywhere. It does not reach a server, because
            there is no server involved. Close the tab and nothing of it remains.
          </p>
          <p className="type-body mt-4">
            You do not have to take that on trust. Open your browser&rsquo;s network panel
            and run it. The page also counts network requests itself and shows the number
            while the camera is on. It reads zero.
          </p>
        </Block>

        <Block term="What is collected">
          <p className="type-body">
            No personal information is collected or held. There is no account, no sign up,
            no form, no newsletter and no contact database on this site.
          </p>
          <p className="type-body mt-4">
            The site uses Vercel Speed Insights to measure how fast pages load. It is
            first party, sets no cookies, and records page performance rather than people.
            It is suspended entirely while the camera is running, so it cannot be the thing
            that makes the counter above read anything other than zero.
          </p>
        </Block>

        <Block term="Cookies">
          <p className="type-body">This site sets no cookies.</p>
        </Block>

        <Block term="Who this is">
          <p className="type-body">
            {LEGAL_NAME}, ACN {ACN}, Australia.
          </p>
          <p className="type-body mt-4">
            Questions about any of the above:{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-chalk underline">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </Block>
      </div>
    </main>
  );
}

function Block({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 lg:col-span-12 lg:grid-cols-12 lg:gap-8">
      <h2 className="type-ledger lg:col-span-3">{term}</h2>
      <div className="max-w-[62ch] lg:col-span-9">{children}</div>
    </section>
  );
}
