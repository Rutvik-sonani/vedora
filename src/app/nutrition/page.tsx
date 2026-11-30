import type { Metadata } from "next";
import { DivisionHero } from "@/components/DivisionHero";
import { Gallery } from "@/components/Gallery";
import { InquiryCta } from "@/components/InquiryCta";
import { ProductCard } from "@/components/ProductCard";
import { ApplicationsSection } from "@/components/ApplicationsSection";
import { galleries } from "@/data/products";
import { storeCardProduct, type StoreList } from "@/lib/store-api";
import { storeGet } from "@/lib/store-server";

export const metadata: Metadata = {
  title: "VEDORA NUTRITION",
  description:
    "Alfalfa, amla, vitamin B12, harde, moringa, and trifala powders from VEDORA NUTRITION.",
};

export const dynamic = "force-dynamic";

export default async function NutritionPage() {
  const list = await storeGet<StoreList>("/api/v1/products?division=nutrition&limit=100&sort=name");
  const items = (list?.items ?? []).map(storeCardProduct);
  return (
    <>
      <DivisionHero
        eyebrow="VEDORA NUTRITION"
        title="Nutrition Inspired by Nature."
        subtitle="Nutritional and superfood powders."
        image="/images/spice-bowls.jpg"
        imageAlt="Botanical spices, seeds, and powders arranged on wood"
      />
      <section className="bg-cream px-5 py-12 sm:px-8 lg:px-10">
        <p className="mx-auto w-full max-w-7xl text-lg leading-relaxed text-ink/80">
          Powders from VEDORA NUTRITION: alfalfa, amla, vitamin B12, harde, moringa, and trifala.
        </p>
      </section>
      <section className="bg-white px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto w-full max-w-7xl">
          <h2 className="font-display text-2xl text-forest sm:text-3xl">The range</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </div>
      </section>
      <section className="bg-beige px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto w-full max-w-7xl">
          <h2 className="font-display text-2xl text-forest">Product image gallery</h2>
          <p className="mt-3 max-w-2xl text-ink/70">
            A visual selection of botanical ingredients and powders associated with this division.
          </p>
          <div className="mt-8">
            <Gallery images={galleries.nutrition} />
          </div>
        </div>
      </section>
      <ApplicationsSection />
      <InquiryCta />
    </>
  );
}
