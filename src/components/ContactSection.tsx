import type { ReactNode } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { company, isPhone } from "@/data/site";
import type { DivisionChoice } from "@/lib/inquiry";
import { cn } from "@/lib/cn";
import { InquiryForm } from "./InquiryForm";

export function ContactSection({
  asPage = false,
  intent,
  product,
  division,
  intro,
}: {
  asPage?: boolean;
  intent?: string;
  product?: string;
  division?: string;
  intro?: string;
}) {
  const Title = asPage ? "h1" : "h2";
  const safeDivision = division === "naturals" || division === "nutrition" || division === "both" ? division : "";

  return (
    <section id="contact" className={cn("bg-cream", asPage ? "pb-16 pt-32 sm:pb-20" : "py-12 sm:py-16")}>
      <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-10">
        <div className="lg:col-span-4">
          <p className="text-[0.72rem] font-medium uppercase tracking-[0.28em] text-botanical">Contact</p>
          <Title className="mt-3 font-display text-3xl font-medium leading-tight text-forest sm:text-4xl">
            Let&apos;s Build Something Natural Together.
          </Title>
          <p className="mt-5 text-ink/75">
            {intro || "Share your requirement for VEDORA NATURALS, VEDORA NUTRITION, or both. You can also call, email, or write to the Surat office."}
          </p>
          <ul className="mt-8 space-y-5 text-sm">
            <ContactRow icon={MapPin} label="Company Address" value={company.addressLines.join("\n")} />
            <li className="flex gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold" strokeWidth={1.25} />
              <span>
                <span className="block text-[0.65rem] uppercase tracking-[0.16em] text-forest/50">Business Email</span>
                {company.emails.map((email) => (
                  <a key={email} href={`mailto:${email}`} className="mt-1 block text-ink hover:text-forest">{email}</a>
                ))}
              </span>
            </li>
            <ContactRow icon={Phone} label="Contact Number" value={company.phone} href={isPhone(company.phone) ? `tel:${company.phoneHref}` : undefined} />
            <ContactRow icon={InstagramMark} label="Instagram" value={company.instagramHandle} href={company.instagram} external />
          </ul>
          <div className="mt-6 overflow-hidden border border-gold/40 bg-white">
            <iframe
              title="VEDORA office on Google Maps"
              src={company.mapEmbedUrl}
              className="h-56 w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <a href={company.mapUrl} target="_blank" rel="noreferrer" className="block px-4 py-3 text-sm text-forest underline decoration-gold underline-offset-4">
              Open in Google Maps
            </a>
          </div>
        </div>
        <div className="lg:col-span-8">
          <InquiryForm
            intent={intent}
            defaultProduct={product}
            defaultDivision={safeDivision as DivisionChoice | ""}
          />
        </div>
      </div>
    </section>
  );
}

function InstagramMark({ className }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="12" cy="12" r="3.5" />
      <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ContactRow({
  icon: Icon,
  label,
  value,
  href,
  external = false,
}: {
  icon: (props: { className?: string; strokeWidth?: number }) => ReactNode;
  label: string;
  value: string;
  href?: string;
  external?: boolean;
}) {
  const content = (
    <>
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gold" strokeWidth={1.25} />
      <span>
        <span className="block text-[0.65rem] uppercase tracking-[0.16em] text-forest/50">{label}</span>
        <span className="mt-1 block whitespace-pre-line text-ink">{value}</span>
      </span>
    </>
  );
  if (!href) return <li className="flex gap-3">{content}</li>;
  return (
    <li>
      <a
        href={href}
        className="flex gap-3 hover:text-forest"
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {content}
      </a>
    </li>
  );
}
