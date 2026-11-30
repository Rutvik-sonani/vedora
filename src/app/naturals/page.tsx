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
  title: "VEDORA NATURALS",
  description:
    "Beetroot, carrot, garlic, green chilli, onion, spinach, and tomato powders from VEDORA NATURALS.",
};

export const dynamic = "force-dynamic";

export default async function NaturalsPage() {
  const list = await storeGet<StoreList>("/api/v1/products?division=naturals&limit=100&sort=name");
  const items = (list?.items ?? []).map(storeCardProduct);
  return (
    <>
      <DivisionHero
        eyebrow="VEDORA NATURALS"
        title="Discover the Natural Goodness of Every Ingredient."
        subtitle="Dehydrated fruit and vegetables."
        image="/images/fruit-assortment.jpg"
        imageAlt="Fresh pineapple, citrus, and tropical fruit arranged together"
      />
      <section className="bg-cream px-5 py-12 sm:px-8 lg:px-10">
        <p className="mx-auto w-full max-w-7xl text-lg leading-relaxed text-ink/80">
          Vegetable powders from VEDORA NATURALS: beetroot, carrot, garlic, green chilli, onion, spinach, and tomato.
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
            A visual selection of fruit, vegetable, and dehydrated formats associated with this division.
          </p>
          <div className="mt-8">
            <Gallery images={galleries.naturals} />
          </div>
        </div>
      </section>
      <ApplicationsSection />
      <InquiryCta />
    </>
  );
}
