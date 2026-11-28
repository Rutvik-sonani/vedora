import { leaders, leadership } from "@/data/site";
import { Reveal } from "./Reveal";

export function LeadershipSection() {
  return (
    <section id="leadership" className="bg-white py-12 sm:py-16">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <Reveal className="max-w-3xl">
          <p className="text-[0.72rem] font-medium uppercase tracking-[0.28em] text-botanical">{leadership.eyebrow}</p>
          <h2 className="mt-3 font-display text-3xl font-medium leading-tight text-forest sm:text-4xl">{leadership.title}</h2>
          <div className="mt-6 space-y-4 leading-relaxed text-ink/80">
            {leadership.intro.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </Reveal>
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {leaders.map((leader, index) => (
            <Reveal key={leader.name} delay={index * 0.06}>
              <article className="h-full border border-gold/40 bg-cream p-6 sm:p-8">
                <p className="text-[0.68rem] uppercase tracking-[0.18em] text-gold">{leader.role}</p>
                <h3 className="mt-2 font-display text-2xl text-forest">{leader.name}</h3>
                <div className="mt-5 space-y-4 text-sm leading-relaxed text-ink/75">
                  {leader.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-10 border border-beige bg-cream p-6 sm:p-10">
          <h2 className="font-display text-2xl text-forest">{leadership.visionTitle}</h2>
          <div className="mt-5 max-w-3xl space-y-4 leading-relaxed text-ink/80">
            {leadership.vision.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <blockquote className="mt-6 border-l-2 border-gold pl-5 font-display text-xl italic text-forest">
            “{leadership.quote}”
          </blockquote>
        </Reveal>
      </div>
    </section>
  );
}
