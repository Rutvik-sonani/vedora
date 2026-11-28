const origin = process.env.API_ORIGIN ?? "http://127.0.0.1:4000";

export async function storeGet<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${origin}${path}`, { cache: "no-store" });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: T };
    return body.data ?? null;
  } catch {
    return null;
  }
}

export type StoreProduct = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription: string;
  description: string;
  currentPrice: number | null;
  price: number | null;
  salePrice?: number | null;
  weight?: number | null;
  weightUnit?: string;
  purchasable: boolean;
  available?: number;
  availability: string;
  media: { url: string; alt?: string; kind?: string }[];
  division: { slug?: string; name?: string } | null;
  categories: { slug?: string; name?: string }[];
  variants: { id: string; label: string; currentPrice: number | null; available: number; packaging?: string }[];
  specifications: { label: string; value: string }[];
  applications: string[];
  ingredients?: string;
  storageInstructions?: string;
  seoTitle?: string;
  seoDescription?: string;
  reviews?: { id: string; rating: number; title?: string; body: string; name?: string; city?: string; verifiedPurchase?: boolean; media?: { url: string; kind: "image" | "video" }[] }[];
  offers?: { title: string; slug: string; couponCode?: string }[];
};

export type StoreList = { items: StoreProduct[]; page: number; pages: number; total: number };

export function storeCardProduct(product: StoreProduct) {
  const discounted = product.variants.length === 0 && product.price != null && product.salePrice != null && product.salePrice < product.price;
  return {
    slug: product.slug,
    name: product.name,
    summary: product.shortDescription || product.description,
    image: product.media[0]?.url || "",
    imageAlt: product.media[0]?.alt || product.name,
    division: product.division?.name || product.division?.slug || "",
    priceLabel: product.currentPrice == null ? "Price on request" : discounted ? `₹${product.salePrice}` : `₹${product.currentPrice}`,
    comparePrice: discounted ? `₹${product.price}` : undefined,
    variantId: product.variants[0]?.id,
    available: product.variants[0]?.available ?? product.available ?? 0,
  };
}

export type StoreBanner = { _id: string; title: string; imageUrl?: string; href?: string; active?: boolean };

export type StoreDivision = { _id: string; slug: string; name: string; tagline?: string; description?: string; active?: boolean };
