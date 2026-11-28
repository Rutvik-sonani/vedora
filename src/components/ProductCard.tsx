"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { divisionLabel } from "@/data/products";
import { AddToCartControl } from "./PurchasePanel";

type CardProduct = {
  slug: string;
  name: string;
  summary: string;
  image: string;
  imageAlt: string;
  division: string;
  priceLabel?: string;
  comparePrice?: string;
  variantId?: string;
  available?: number;
};

export function ProductCard({ product }: { product: CardProduct }) {
  const division = product.division === "naturals" || product.division === "nutrition" ? divisionLabel(product.division) : product.division;
  return (
    <article className="group flex h-full flex-col border border-beige bg-white transition duration-500 hover:-translate-y-1 hover:shadow-[0_22px_40px_-30px_rgba(18,59,32,0.8)] motion-reduce:hover:translate-y-0">
      <Link href={`/products/${product.slug}`} className="flex flex-1 flex-col">
        <div className="relative aspect-[3/2] overflow-hidden bg-beige">
          {product.available != null && product.available < 1 ? (
            <span className="absolute left-3 top-3 z-10 bg-forest px-2 py-1 text-[0.65rem] uppercase tracking-[0.14em] text-cream">Out of stock</span>
          ) : null}
          {product.image ? (
            <Image
              src={product.image}
              alt={product.imageAlt}
              fill
              className="object-cover transition duration-700 group-hover:scale-105 motion-reduce:group-hover:scale-100"
              sizes="(max-width: 768px) 100vw, 33vw"
            />
          ) : null}
        </div>
        <div className="flex flex-1 flex-col p-5 pb-0">
          <p className="text-[0.68rem] uppercase tracking-[0.18em] text-gold">{division}</p>
          <h3 className="mt-2 font-display text-xl text-forest">{product.name}</h3>
          <p className="mt-2 flex-1 text-sm leading-relaxed text-ink/70">{product.summary}</p>
          {product.priceLabel ? <p className="mt-3 text-sm text-forest">{product.comparePrice ? <span className="mr-2 text-ink/45 line-through">{product.comparePrice}</span> : null}{product.priceLabel}</p> : null}
          <span className="mt-5 inline-flex items-center gap-2 text-[0.72rem] uppercase tracking-[0.16em] text-forest/60 transition group-hover:text-forest">
            Explore
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.25} />
          </span>
        </div>
      </Link>
      <div className="p-5">
        <AddToCartControl slug={product.slug} variantId={product.variantId} available={product.available} compact />
      </div>
    </article>
  );
}
