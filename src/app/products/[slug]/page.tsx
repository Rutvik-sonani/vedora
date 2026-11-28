import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { ProductGallery } from "@/components/ProductGallery";
import { ProductOffer } from "@/components/PurchasePanel";
import { divisionLabel, getProduct, getRelated } from "@/data/products";
import { storeGet, type StoreProduct } from "@/lib/store-api";

type Props = { params: Promise<{ slug: string }> };

export const dynamic = "force-dynamic";

async function loadStoreProduct(slug: string) {
  return storeGet<StoreProduct>(`/api/v1/products/${encodeURIComponent(slug)}`);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return { title: "Product" };
  return {
    title: product.name,
    description: product.summary,
    openGraph: {
      title: product.name,
      description: product.summary,
      images: [{ url: product.image, alt: product.imageAlt }],
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();
  const store = await loadStoreProduct(slug);
  const storePhotos = (store?.media ?? []).filter((item) => item.url.startsWith("/product-images/"));
  const photos = storePhotos.length
    ? storePhotos.map((item) => ({ url: item.url, alt: item.alt || product.name }))
    : [{ url: product.image, alt: product.imageAlt }];
  const specifications = (store?.specifications ?? product.specifications).filter(
    (row) => row.label && row.value && row.value !== "To be confirmed",
  );
  const applications = (store?.applications ?? product.applications).filter(Boolean);
  const description = store?.description || product.description;
  const summary = store?.shortDescription || product.summary;
  const related = getRelated(slug, 3);

  return (
    <article className="bg-cream pb-20 pt-32">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:px-10">
        <div className="lg:col-span-6">
          <ProductGallery images={photos} name={product.name} />
        </div>
        <div className="lg:col-span-6">
          <p className="text-[0.72rem] uppercase tracking-[0.22em] text-gold">{store?.division?.name || divisionLabel(product.division)}</p>
          <h1 className="mt-3 font-display text-3xl font-medium text-forest sm:text-4xl">{product.name}</h1>
          <ProductOffer
            slug={product.slug}
            commerce
            price={store?.currentPrice ?? null}
            compareAt={store && store.variants.length === 0 && store.price != null && store.salePrice != null && store.salePrice < store.price ? store.price : null}
            weight={store?.weight == null ? "" : `${store.weight} ${store.weightUnit === "kg" ? "kg" : "g"}`}
            available={product.available}
            variants={(store?.variants ?? []).map((item) => ({ ...item, available: product.available }))}
          />
          {summary ? <p className="mt-4 text-lg text-ink/80">{summary}</p> : null}
          {description ? <p className="mt-4 leading-relaxed text-ink/75">{description}</p> : null}
          {store?.ingredients ? (
            <div className="mt-8">
              <h2 className="font-display text-2xl text-forest">Ingredients</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/75">{store.ingredients}</p>
            </div>
          ) : null}
          {store?.storageInstructions ? (
            <div className="mt-8">
              <h2 className="font-display text-2xl text-forest">Storage</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink/75">{store.storageInstructions}</p>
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
              <ProductCard
                key={item.slug}
                product={{
                  slug: item.slug,
                  name: item.name,
                  summary: item.summary,
                  image: item.image,
                  imageAlt: item.imageAlt,
                  division: item.division,
                  priceLabel: "Price on request",
                  available: item.available,
                }}
              />
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
