import type { Metadata } from "next";
import Link from "next/link";
import { company } from "@/data/site";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "Draft terms for using the VEDORA CRUNCHY FOOD LLP website and inquiry form.",
};

export default function TermsPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 pb-24 pt-32 sm:px-8 sm:pt-36">
      <p className="text-[0.72rem] uppercase tracking-[0.22em] text-gold">Draft for company review</p>
      <h1 className="mt-3 font-display text-3xl text-forest sm:text-4xl">Terms & Conditions</h1>
      <div className="mt-8 space-y-5 leading-relaxed text-ink/80">
        <p>
          These terms are a draft for VEDORA CRUNCHY FOOD LLP and should be reviewed before publication. Using the website means you can browse the product information and send a business inquiry.
        </p>
        <p>
          Product descriptions introduce the range. They are not a confirmed offer, a specification, or a health claim. Packaging, quantity, and commercial terms are agreed separately after an inquiry.
        </p>
        <p>
          Photographs illustrate ingredients and formats. Where a caption says a picture is illustrative or shows a source ingredient, it should not be read as the finished specification.
        </p>
        <p>
          Application areas are potential uses, not evidence of existing customers or confirmed supply. Certifications, production capacity, and facility claims are omitted until the company provides them.
        </p>
        <p>
          Governing law and liability terms are to be confirmed by the company. Questions can be sent to{" "}
          {company.emails.map((email, index) => (
            <span key={email}>
              {index > 0 ? " or " : null}
              <a href={`mailto:${email}`} className="text-forest underline decoration-gold underline-offset-4">{email}</a>
            </span>
          ))}
          {" "}
          or through the{" "}
          <Link href="/contact" className="text-forest underline decoration-gold underline-offset-4">
            contact form
          </Link>
          .
        </p>
      </div>
    </article>
  );
}
