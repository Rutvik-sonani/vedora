import type { Metadata } from "next";
import Link from "next/link";
import { company } from "@/data/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Draft privacy notice for enquiries sent through the VEDORA website.",
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 pb-24 pt-32 sm:px-8 sm:pt-36">
      <p className="text-[0.72rem] uppercase tracking-[0.22em] text-gold">Draft for company review</p>
      <h1 className="mt-3 font-display text-3xl text-forest sm:text-4xl">Privacy Policy</h1>
      <div className="mt-8 space-y-5 leading-relaxed text-ink/80">
        <p>
          This notice describes how enquiry details submitted through the VEDORA CRUNCHY FOOD LLP website are handled. It is a working draft and should be approved by the company before it is treated as a final policy.
        </p>
        <p>
          The inquiry form asks for your name, company, email address, phone number, country, interested division, product of interest, estimated quantity, and message. Those details are stored so the team can respond. They are not sold through this website.
        </p>
        <p>
          If a delivery mailbox is connected later, the same details may also be forwarded to that mailbox. You can also write to{" "}
          {company.emails.map((email, index) => (
            <span key={email}>
              {index > 0 ? " or " : null}
              <a href={`mailto:${email}`} className="text-forest underline decoration-gold underline-offset-4">{email}</a>
            </span>
          ))}
          {" "}
          or call {company.phone}.
        </p>
        <p>
          To ask about an inquiry you have sent, use the contact form or the business email above. Legal jurisdiction and retention periods are to be confirmed by the company.
        </p>
        <p>
          <Link href="/contact" className="text-forest underline decoration-gold underline-offset-4">
            Return to the inquiry form
          </Link>
        </p>
      </div>
    </article>
  );
}
