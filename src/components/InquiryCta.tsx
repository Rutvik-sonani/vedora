import Image from "next/image";
import { ButtonLink } from "./ButtonLink";

export function InquiryCta() {
  return (
    <section className="relative overflow-hidden bg-forest text-cream">
      <div className="absolute inset-y-0 right-0 hidden w-[46%] lg:block">
        <Image
          src="/images/fruit-assortment.jpg"
          alt=""
          fill
          className="object-cover opacity-50"
          sizes="46vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-forest via-forest/75 to-forest/10" />
      </div>
      <div className="pointer-events-none absolute left-6 top-6 h-16 w-16 border-l border-t border-gold/70" />
      <div className="pointer-events-none absolute bottom-6 right-6 h-16 w-16 border-b border-r border-gold/70" />
      <div className="relative mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10">
        <p className="text-[0.72rem] uppercase tracking-[0.28em] text-gold">Business enquiry</p>
        <h2 className="mt-3 max-w-2xl font-display text-3xl font-medium leading-tight sm:text-4xl">
          Looking for Quality Food & Nutrition Ingredients?
        </h2>
        <p className="mt-5 max-w-xl text-cream/80">
          Whether you are exploring dehydrated fruit and vegetable products or nutritional and botanical powders, connect with VEDORA to discuss your requirements.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/contact?intent=quote" variant="gold">
            Request a Quote
          </ButtonLink>
          <ButtonLink href="/contact" variant="light">
            Contact Our Team
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
