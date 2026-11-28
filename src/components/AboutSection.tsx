import Image from "next/image";
import Link from "next/link";
import { aboutStory, leadership } from "@/data/site";
import { ButtonLink } from "./ButtonLink";
import { Reveal } from "./Reveal";

export function AboutSection({ asPage = false, copy }: { asPage?: boolean; copy?: { title?: string; paragraphs?: string[]; vision?: string; mission?: string } }) {
  const Title = asPage ? "h1" : "h2";
  const source = copy?.paragraphs?.length ? copy.paragraphs : aboutStory.paragraphs;
  const paragraphs = asPage ? source : source.slice(0, 2);
  return (
    <section id="about" className={asPage ? "bg-cream pb-16 pt-32 sm:pb-20" : "bg-cream py-12 sm:py-16"}>
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:px-10">
        <Reveal>
          <p className="text-[0.72rem] font-medium uppercase tracking-[0.28em] text-botanical">About VEDORA</p>
          <Title className="mt-3 font-display text-3xl font-medium leading-tight text-forest sm:text-4xl">
            {copy?.title || aboutStory.title}
          </Title>
          <div className="mt-5 space-y-4 leading-relaxed text-ink/80">
            {paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <article className="border border-gold/40 bg-white p-5">
              <h3 className="font-display text-2xl text-forest">Vision</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink/75">{copy?.vision || leadership.vision[0]}</p>
            </article>
            <article className="border border-gold/40 bg-white p-5">
              <h3 className="font-display text-2xl text-forest">Mission</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink/75">{copy?.mission || leadership.vision[1]}</p>
            </article>
          </div>
          {asPage ? null : (
            <Link href="/about#leadership" className="mt-6 inline-flex text-sm text-forest underline decoration-gold underline-offset-4">
              Read about the directors
            </Link>
          )}
          <div className="mt-8 border-t border-beige pt-6">
            <h3 className="font-display text-xl text-forest">VEDORA NATURALS and VEDORA NUTRITION</h3>
            <p className="mt-3 text-sm leading-relaxed text-ink/75">
              VEDORA NATURALS holds the vegetable powders. VEDORA NUTRITION holds alfalfa, amla, vitamin B12, harde, moringa, and trifala powders. The divisions are not combined.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/naturals" variant="secondary">
                VEDORA NATURALS
              </ButtonLink>
              <ButtonLink href="/nutrition" variant="secondary">
                VEDORA NUTRITION
              </ButtonLink>
            </div>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <div className="relative h-56 overflow-hidden sm:h-72">
            <Image
              src="/images/market.jpg"
              alt="A produce market filled with fresh fruit and vegetables"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <div className="absolute bottom-5 left-5 right-5 border border-gold/50 bg-cream/95 p-5">
              <p className="text-[0.68rem] uppercase tracking-[0.2em] text-gold">VEDORA</p>
              <p className="mt-2 font-display text-xl text-forest">Healthy crunch everyday.</p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
