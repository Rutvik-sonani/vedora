import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { ProductGallery } from "@/components/ProductGallery";
import { ProductOffer } from "@/components/PurchasePanel";
import { storeCardProduct, type StoreList, type StoreProduct } from "@/lib/store-api";
import { storeGet } from "@/lib/store-server";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

async function loadStoreProduct(slug: string) {
  return storeGet<StoreProduct>(`/api/v1/products/${encodeURIComponent(slug)}`);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await loadStoreProduct(slug);
  if (!product) return { title: "Product" };
  const title = product.seoTitle || product.name;
  const description = product.seoDescription || product.shortDescription || product.description || "";
  const image = product.media[0]?.url;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: image ? [{ url: image, alt: product.media[0]?.alt || title }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = await loadStoreProduct(slug);
  if (!product) notFound();
  const divisionSlug = product.division?.slug ?? "";
  const relatedList = divisionSlug
    ? await storeGet<StoreList>(`/api/v1/products?division=${encodeURIComponent(divisionSlug)}&limit=8&sort=name`)
    : null;
  const related = (relatedList?.items ?? []).filter((item) => item.slug !== product.slug && item.media[0]?.url).slice(0, 3);
  const photos = product.media.filter((item) => item.url).map((item) => ({ url: item.url, alt: item.alt || product.name }));
  const weight = product.weight == null ? "" : `${product.weight} ${product.weightUnit === "kg" ? "kg" : "g"}`;
  const specifications = product.specifications.filter((row) => row.label && row.value);
  const applications = product.applications.filter(Boolean);
  const card = storeCardProduct(product);

  return (
    <article className="bg-cream pb-20 pt-32">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:px-10">
        <div className="lg:col-span-6">
          {photos.length ? <ProductGallery images={photos} name={product.name} /> : (
            <div className="flex aspect-[3/2] items-end bg-beige p-6">
              <p className="font-display text-3xl text-forest">{product.name}</p>
            </div>
          )}
        </div>
        <div className="lg:col-span-6">
          {product.division?.name ? <p className="text-[0.72rem] uppercase tracking-[0.22em] text-gold">{product.division.name}</p> : null}
          <h1 className="mt-3 font-display text-3xl font-medium text-forest sm:text-4xl">{product.name}</h1>
          <ProductOffer
            slug={product.slug}
            commerce
            price={product.currentPrice}
            compareAt={product.variants.length === 0 && product.price != null && product.salePrice != null && product.salePrice < product.price ? product.price : null}
            weight={weight}
            available={card.available}
            variants={product.variants}
          />
          {product.shortDescription ? <p className="mt-4 text-lg text-ink/80">{product.shortDescription}</p> : null}
          {product.description ? <p className="mt-4 leading-relaxed text-ink/75">{product.description}</p> : null}
          {product.ingredients ? (
            <div className="mt-8">
              <h2 className="font-display text-2xl text-forest">Ingredients</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/75">{product.ingredients}</p>
            </div>
          ) : null}
          {product.storageInstructions ? (
            <div className="mt-8">
              <h2 className="font-display text-2xl text-forest">Storage</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/75">{product.storageInstructions}</p>
            </div>
          ) : null}
          {specifications.length ? (
            <div className="mt-8">
              <h2 className="font-display text-2xl text-forest">Specifications</h2>
              <dl className="mt-4 border-t border-beige">
                {specifications.map((row) => (
                  <div key={row.label} className="grid grid-cols-2 gap-4 border-b border-beige py-3 text-sm">
                    <dt className="text-ink/60">{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
          {applications.length ? (
            <div className="mt-8">
              <h2 className="font-display text-2xl text-forest">Applications</h2>
              <ul className="mt-4 space-y-2 text-sm text-ink/80">
                {applications.map((item) => (
                  <li key={item} className="border-l border-gold pl-3">{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
      {related.length ? (
        <section className="mx-auto mt-16 w-full max-w-7xl px-5 sm:px-8 lg:px-10">
          <h2 className="font-display text-2xl text-forest">More from this division</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.slug} product={storeCardProduct(item)} />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
