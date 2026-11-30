import Image from "next/image";
import Link from "next/link";
import { company } from "@/data/site";
import { storeGet } from "@/lib/store-server";
import type { StoreBanner } from "@/lib/store-api";
import type { Testimonial } from "@/data/testimonials";
import { BrandIntroduction } from "@/components/BrandIntroduction";
import { HeroSection } from "@/components/HeroSection";
import { InquiryCta } from "@/components/InquiryCta";
import { TestimonialsSection } from "@/components/TestimonialsSection";
import { ArrowUpRight } from "lucide-react";
import type { StoreDivision } from "@/lib/store-api";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: company.legalName,
  slogan: company.tagline,
  email: company.email,
  telephone: company.phoneHref,
  sameAs: [company.instagram],
  address: {
    "@type": "PostalAddress",
    streetAddress: company.streetAddress,
    addressLocality: company.locality,
    addressRegion: company.region,
    postalCode: company.postalCode,
    addressCountry: "IN",
  },
  description:
    "VEDORA CRUNCHY FOOD LLP develops, processes, and supplies dehydrated fruits, vegetables, nutritional powders, herbal powders, and natural food ingredients.",
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [banners, featuredReviews, divisions] = await Promise.all([
    storeGet<StoreBanner[]>("/api/v1/banners"),
    storeGet<{ id: string; name: string; location: string; division: string; quote: string; title?: string; rating: number; format?: "text" | "image" | "video"; media?: { url: string; kind: "image" | "video" }[]; verifiedPurchase?: boolean }[]>("/api/v1/reviews/featured"),
    storeGet<StoreDivision[]>("/api/v1/divisions"),
  ]);
  const stories: Testimonial[] | undefined = featuredReviews?.length
    ? featuredReviews.map((review) => ({ ...review, sample: false }))
    : undefined;
  const publishedBanners = (banners ?? []).filter((banner) => banner.active !== false && banner.imageUrl);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <HeroSection />
      {publishedBanners.length ? (
        <section className="bg-white px-5 py-10 sm:px-8 lg:px-10">
          <div className="mx-auto grid w-full max-w-7xl gap-4 md:grid-cols-2">
            {publishedBanners.map((banner) => {
              const image = (
                <div className="relative h-40 overflow-hidden bg-beige sm:h-48">
                  <Image src={banner.imageUrl || ""} alt={banner.title} fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" />
                  <p className="absolute bottom-3 left-3 bg-cream/90 px-3 py-1.5 font-display text-lg text-forest">{banner.title}</p>
                </div>
              );
              return banner.href ? (
                <Link key={banner._id} href={banner.href}>{image}</Link>
              ) : (
                <div key={banner._id}>{image}</div>
              );
            })}
          </div>
        </section>
      ) : null}
      <BrandIntroduction text="VEDORA CRUNCHY FOOD LLP develops, processes, and supplies dehydrated fruits, vegetables, nutritional powders, herbal powders, and natural food ingredients." />
      {(divisions ?? []).length ? (
        <section className="bg-white py-12 sm:py-16">
          <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
            <h2 className="font-display text-3xl font-medium leading-tight text-forest sm:text-4xl">Our Divisions</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {(divisions ?? []).map((division) => (
                <Link key={division._id} href={division.slug === "naturals" || division.slug === "nutrition" ? `/${division.slug}` : `/products?division=${division.slug}`} className="group flex h-full flex-col border border-beige bg-cream p-6 transition duration-500 hover:-translate-y-1 hover:shadow-[0_22px_40px_-30px_rgba(18,59,32,0.8)] motion-reduce:hover:translate-y-0 sm:p-8">
                  <p className="text-[0.68rem] uppercase tracking-[0.18em] text-gold">{division.tagline || "Division"}</p>
                  <h3 className="mt-3 font-display text-3xl text-forest">{division.name}</h3>
                  {division.description ? <p className="mt-4 flex-1 text-sm leading-relaxed text-ink/75">{division.description}</p> : <span className="flex-1" />}
                  <span className="mt-6 inline-flex items-center gap-2 text-[0.72rem] uppercase tracking-[0.16em] text-forest/60 transition group-hover:text-forest">
                    Explore
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.25} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      <TestimonialsSection stories={stories} />
      <InquiryCta />
    </>
  );
}
