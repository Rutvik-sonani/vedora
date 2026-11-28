import Image from "next/image";
import { applications } from "@/data/site";
import { Reveal } from "./Reveal";

export function ApplicationsSection() {
  return (
    <section className="bg-cream py-12 sm:py-16">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <Reveal className="max-w-3xl">
          <p className="text-[0.72rem] font-medium uppercase tracking-[0.28em] text-botanical">Applications</p>
          <h2 className="mt-3 font-display text-3xl font-medium leading-tight text-forest sm:text-4xl">
            Nature&apos;s Ingredients. Endless Possibilities.
          </h2>
          <p className="mt-4 text-ink/75">
            VEDORA aims to supply households, food manufacturers, restaurants, cloud kitchens, bakeries, snack manufacturers, health-food brands, wellness businesses, and other B2B customers. The areas below describe possible uses, not confirmed supply agreements.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {applications.map((item, index) => (
            <Reveal key={item.title} delay={index * 0.04}>
              <article className="relative h-40 overflow-hidden sm:h-44">
                <Image src={item.image} alt={item.imageAlt} fill className="object-cover" sizes="(max-width: 768px) 100vw, 33vw" />
                <div className="absolute inset-0 bg-gradient-to-t from-forest/85 via-forest/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-cream">
                  <p className="text-[0.65rem] uppercase tracking-[0.2em] text-gold">Potential application</p>
                  <h3 className="mt-1 font-display text-xl">{item.title}</h3>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
