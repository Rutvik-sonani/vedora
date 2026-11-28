import Image from "next/image";
import { BotanicalDecor } from "./BotanicalDecor";
import { ButtonLink } from "./ButtonLink";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-cream">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(199,149,32,0.16),transparent_42%),radial-gradient(ellipse_at_bottom_right,rgba(101,163,60,0.14),transparent_40%)]" />
      <BotanicalDecor />
      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-8 px-5 pb-12 pt-28 sm:px-8 lg:grid-cols-12 lg:gap-8 lg:px-10 lg:pb-16 lg:pt-32">
        <div className="lg:col-span-6">
          <p className="rise text-[0.72rem] font-medium uppercase tracking-[0.28em] text-botanical">
            VEDORA CRUNCHY FOOD LLP
          </p>
          <p className="rise rise-1 mt-3 font-display text-lg italic text-gold">Healthy crunch everyday.</p>
          <h1 className="rise rise-2 mt-4 font-display text-3xl font-medium leading-tight text-forest sm:text-4xl">
            Nature&apos;s Goodness. Crafted for Better Living.
          </h1>
          <div className="rise rise-2 gold-rule mt-6" />
          <p className="rise rise-3 mt-6 max-w-xl text-base leading-relaxed text-ink/80 sm:text-lg">
            VEDORA develops and supplies dehydrated fruits, vegetables, nutritional powders, herbal powders, and natural food ingredients from Surat for households and businesses.
          </p>
          <div className="rise rise-3 mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/products">Explore Our Products</ButtonLink>
            <ButtonLink href="/about" variant="secondary">
              Discover VEDORA
            </ButtonLink>
          </div>
        </div>
        <div className="lg:col-span-6">
          <div className="relative mx-auto h-52 w-full max-w-md sm:h-64 lg:h-72">
            <div className="absolute right-0 top-8 h-[76%] w-[84%] overflow-hidden bg-beige shadow-[0_24px_50px_-32px_rgba(18,59,32,0.7)]">
              <Image
                src="/images/dried-bowl.jpg"
                alt="Dehydrated orange, apple, and banana slices arranged in a white bowl"
                fill
                priority
                className="object-cover"
                sizes="(max-width: 1024px) 90vw, 38vw"
              />
              <span className="pointer-events-none absolute inset-3 border border-gold/60" />
            </div>
            <div className="absolute bottom-2 left-0 h-20 w-16 overflow-hidden border border-cream bg-white shadow-[0_16px_40px_-24px_rgba(18,59,32,0.8)] sm:h-24 sm:w-20">
              <Image
                src="/images/banana-chips.jpg"
                alt="Golden banana chips served in a bowl"
                fill
                className="object-cover"
                sizes="180px"
              />
            </div>
            <div className="absolute right-1 top-0 h-16 w-14 overflow-hidden border border-gold/50 bg-white sm:h-20 sm:w-16">
              <Image
                src="/images/matcha-bowl.jpg"
                alt="Fine green botanical powder in a ceramic bowl"
                fill
                className="object-cover"
                sizes="150px"
              />
            </div>
          </div>
          <p className="mt-4 text-right text-[0.68rem] uppercase tracking-[0.22em] text-forest/60">
            Fruits · Vegetables · Botanical powders
          </p>
        </div>
      </div>
    </section>
  );
}
