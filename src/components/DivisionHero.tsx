import Image from "next/image";

export function DivisionHero({
  eyebrow,
  title,
  subtitle,
  image,
  imageAlt,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
}) {
  return (
    <section className="relative flex min-h-0 items-end overflow-hidden">
      <Image src={image} alt={imageAlt} fill priority className="object-cover" sizes="100vw" />
      <div className="absolute inset-0 bg-gradient-to-r from-forest/90 via-forest/62 to-forest/20" />
      <div className="relative mx-auto w-full max-w-7xl px-5 pb-8 pt-32 sm:px-8 sm:pt-36 lg:px-10">
        <p className="text-[0.62rem] font-medium uppercase tracking-[0.16em] text-gold sm:text-[0.72rem] sm:tracking-[0.28em]">{eyebrow}</p>
        <h1 className="mt-3 max-w-4xl font-display text-3xl font-medium leading-tight text-cream sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 font-display text-lg italic text-cream/90 sm:text-xl">{subtitle}</p>
      </div>
    </section>
  );
}
