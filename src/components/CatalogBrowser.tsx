"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { products, type Product } from "@/data/products";
import { cn } from "@/lib/cn";
import { ProductCard } from "./ProductCard";

function sortProducts(items: Product[], sort: string) {
  if (sort !== "name") return items;
  return [...items].sort((a, b) => a.name.localeCompare(b.name));
}

export function CatalogBrowser({ initialQuery, initialDivision }: { initialQuery?: string; initialDivision?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery ?? "");
  const [division, setDivision] = useState(initialDivision ?? "");
  const [sort, setSort] = useState("name");

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = products.filter((item) => {
      const inDivision = !division || item.division === division;
      const inSearch = !needle || `${item.name} ${item.summary} ${item.description}`.toLowerCase().includes(needle);
      return inDivision && inSearch;
    });
    return sortProducts(matched, sort);
  }, [query, division, sort]);

  function search(event: FormEvent) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (division) params.set("division", division);
    router.replace(params.size ? `/products?${params.toString()}` : "/products");
  }

  return (
    <>
      <header className="bg-cream px-5 pb-10 pt-36 sm:px-8 lg:px-10">
        <div className="mx-auto w-full max-w-7xl">
          <p className="text-[0.72rem] font-medium uppercase tracking-[0.28em] text-botanical">Catalogue</p>
          <h1 className="mt-3 font-display text-3xl font-medium text-forest sm:text-4xl">Products</h1>
          <p className="mt-4 max-w-2xl text-lg text-ink/75">Published products from VEDORA NATURALS and VEDORA NUTRITION.</p>
          <form onSubmit={search} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" className="w-full border border-beige bg-white px-3 py-3" />
            <button className="bg-forest px-5 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Search</button>
          </form>
          <div className="mt-6 flex flex-wrap gap-3">
            {[
              ["", "All products"],
              ["naturals", "VEDORA NATURALS"],
              ["nutrition", "VEDORA NUTRITION"],
            ].map(([id, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setDivision(id)}
                className={cn("min-h-11 border px-4 py-2 text-[0.72rem] uppercase tracking-[0.14em]", division === id ? "border-forest bg-forest text-cream" : "border-beige bg-white text-forest")}
              >
                {label}
              </button>
            ))}
            <select value={sort} onChange={(event) => setSort(event.target.value)} className="min-h-11 w-full border border-beige bg-white px-3 text-sm text-forest sm:w-auto">
              <option value="name">Name</option>
              <option value="newest">Catalogue order</option>
            </select>
          </div>
        </div>
      </header>
      <section className="bg-white px-5 py-14 sm:px-8 lg:px-10">
        {items.length === 0 ? <p className="mx-auto mb-6 max-w-7xl text-sm text-ink/70">No products match this search.</p> : null}
        <div className="mx-auto grid w-full max-w-7xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((product) => (
            <ProductCard
              key={product.slug}
              product={{
                slug: product.slug,
                name: product.name,
                summary: product.summary,
                division: product.division,
                image: product.image,
                imageAlt: product.imageAlt,
                priceLabel: "Price on request",
                available: product.available,
              }}
            />
          ))}
        </div>
      </section>
    </>
  );
}
