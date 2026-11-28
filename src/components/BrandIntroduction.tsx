import Image from "next/image";
import { pillars } from "@/data/site";
import { Reveal } from "./Reveal";

export function BrandIntroduction({ eyebrow, heading, text }: { eyebrow?: string; heading?: string; text?: string }) {
  return (
    <section id="introduction" className="bg-white py-12 sm:py-16">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:px-10">
        <Reveal className="lg:col-span-6">
          <p className="text-[0.72rem] font-medium uppercase tracking-[0.28em] text-botanical">{eyebrow || "The House"}</p>
          <h2 className="mt-3 font-display text-3xl font-medium leading-tight text-forest sm:text-4xl">
            {heading || "Rooted in Nature. Inspired by Nutrition."}
          </h2>
          <div className="gold-rule mt-6" />
          <p className="mt-6 text-base leading-relaxed text-ink/80 sm:text-lg">
            {text || "VEDORA CRUNCHY FOOD LLP develops, processes, and supplies dehydrated fruits, vegetables, nutritional powders, herbal powders, and natural food ingredients. VEDORA NATURALS and VEDORA NUTRITION each carry their own range."}
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {pillars.map((pillar) => (
              <article key={pillar.title} className="border-t border-gold pt-4">
                <h3 className="font-display text-xl text-forest">{pillar.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/70">{pillar.text}</p>
              </article>
            ))}
          </div>
        </Reveal>
        <Reveal className="lg:col-span-6" delay={0.1}>
          <div className="relative h-56 overflow-hidden sm:h-72">
            <Image
              src="/images/fruit-assortment.jpg"
              alt="Fresh pineapple, citrus, papaya, and other fruit arranged together"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <span className="pointer-events-none absolute inset-4 border border-cream/50" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
