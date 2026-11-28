import { Compass, Gem, Layers, Leaf } from "lucide-react";
import { reasons } from "@/data/site";
import { Reveal } from "./Reveal";

const icons = {
  leaf: Leaf,
  layers: Layers,
  compass: Compass,
  gem: Gem,
};

export function WhyChooseUs() {
  return (
    <section className="bg-beige py-12 sm:py-16">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <Reveal>
          <p className="text-[0.72rem] font-medium uppercase tracking-[0.28em] text-botanical">The Difference</p>
          <h2 className="mt-3 font-display text-3xl font-medium text-forest sm:text-4xl">Why VEDORA?</h2>
        </Reveal>
        <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {reasons.map((reason, index) => {
            const Icon = icons[reason.icon];
            return (
              <Reveal key={reason.title} delay={index * 0.06}>
                <article className="border-t border-gold pt-6">
                  <Icon className="h-7 w-7 text-forest" strokeWidth={1.25} />
                  <h3 className="mt-5 font-display text-2xl text-forest">{reason.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-ink/75">{reason.text}</p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
