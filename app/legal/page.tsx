import type { Metadata } from "next";
import Link from "next/link";

import { LedgerRule } from "@/components/motion";
import {
  COMPANY,
  EFFECTIVE_DATE,
  EFFECTIVE_DATE_DOT,
  EFFECTIVE_DATE_ISO,
  LEGAL_DOCS,
  legalPath,
} from "@/lib/legal";

export const metadata: Metadata = {
  title: "Legal",
  description:
    "The terms and policies that govern the kellertlabs.com website and Kellert Labs: terms of use, privacy, disclaimer, acceptable use, cookies and the app licence.",
  alternates: { canonical: "/legal" },
};

export default function LegalIndex() {
  return (
    <main
      id="main"
      className="page-top mx-auto max-w-[1512px] px-[clamp(20px,4.5vw,88px)] pb-[clamp(80px,12vh,160px)]"
    >
      <LedgerRule fact={`Revised ${EFFECTIVE_DATE_DOT}`} />

      <h1 className="type-display-2 mt-[clamp(24px,4vh,56px)] max-w-[14ch] text-chalk">
        Legal centre
      </h1>

      <p className="type-lede mt-8">
        The terms and policies that govern this website and {COMPANY.name}. Plain language,
        dated, and kept honest. The {COMPANY.product} app carries its own terms at{" "}
        <a
          href={COMPANY.productLegalUrl}
          rel="noopener"
          className="text-chalk underline decoration-chalk-3 underline-offset-[0.22em] transition-colors duration-200 hover:decoration-chalk"
        >
          {COMPANY.productLabel}
        </a>
        .
      </p>

      <p className="type-ledger mt-6 text-chalk-3">
        Last updated <time dateTime={EFFECTIVE_DATE_ISO}>{EFFECTIVE_DATE}</time>
      </p>

      <ul className="mt-14 flex list-none flex-col">
        {LEGAL_DOCS.map((d, i) => (
          <li key={d.slug}>
            <Link
              href={legalPath(d.slug)}
              className="group grid gap-3 border-t border-line py-8 last:border-b sm:grid-cols-12 sm:gap-8"
            >
              <div className="flex items-baseline gap-4 sm:col-span-4">
                <span className="type-ledger text-chalk-3">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="type-title text-chalk">{d.title}</span>
              </div>
              <div className="sm:col-span-8 sm:flex sm:items-start sm:justify-between sm:gap-6">
                <span className="type-body max-w-[60ch] text-chalk-2">{d.summary}</span>
                <span
                  aria-hidden
                  className="mt-1 hidden shrink-0 text-chalk-3 transition-transform duration-200 group-hover:translate-x-1 sm:block"
                >
                  →
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <p className="type-body mt-12 max-w-[68ch]">
        Questions about any of these documents? Email us at{" "}
        <a
          href={`mailto:${COMPANY.contactEmail}`}
          className="text-chalk underline decoration-chalk-3 underline-offset-[0.22em] transition-colors duration-200 hover:decoration-chalk"
        >
          {COMPANY.contactEmail}
        </a>
        .
      </p>
    </main>
  );
}
