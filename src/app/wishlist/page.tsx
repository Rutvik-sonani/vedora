"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getProduct } from "@/data/products";
import { api } from "@/lib/browser-api";
import type { StoreProduct } from "@/lib/store-api";
import { AccountNav } from "@/components/AccountViews";
import { ProductCard } from "@/components/ProductCard";

export default function WishlistPage() {
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api<StoreProduct[]>("/api/v1/customer/wishlist/products")
      .then(setProducts)
      .catch((error: Error) => setMessage(error.message));
  }, []);

  return (
    <section className="bg-cream px-4 pb-20 pt-32 sm:px-8 sm:pt-36">
      <div className="mx-auto max-w-7xl">
        <h1 className="font-display text-4xl text-forest sm:text-5xl">Wishlist</h1>
        <AccountNav />
        {message ? <p className="mt-4 text-ink/70">{message.includes("Authentication") ? <Link href="/login?next=/wishlist" className="underline decoration-gold">Sign in to see your wishlist.</Link> : message}</p> : null}
        {!message && products.length === 0 ? <p className="mt-4 text-ink/70">Your wishlist is empty.</p> : null}
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const local = getProduct(product.slug);
            return (
              <ProductCard
                key={product.id}
                product={{
                  slug: product.slug,
                  name: product.name,
                  summary: product.shortDescription || product.description,
                  division: product.division?.name || "",
                  image: product.media[0]?.url || local?.image || "/images/dried-bowl.jpg",
                  imageAlt: product.media[0]?.alt || local?.imageAlt || product.name,
                  priceLabel: product.currentPrice == null ? "Price on request" : `₹${product.currentPrice}`,
                  variantId: product.variants[0]?.id,
                  available: local?.available ?? 0,
                }}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
