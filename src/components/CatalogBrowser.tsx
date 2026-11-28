"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/browser-api";
import { storeCardProduct, type StoreList } from "@/lib/store-api";
import { cn } from "@/lib/cn";
import { ProductCard } from "./ProductCard";

export function CatalogBrowser({ initialQuery, initialDivision }: { initialQuery?: string; initialDivision?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery ?? "");
  const [division, setDivision] = useState(initialDivision ?? "");
  const [sort, setSort] = useState("name");
  const [items, setItems] = useState<ReturnType<typeof storeCardProduct>[]>([]);
  const [message, setMessage] = useState("Loading products…");

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("limit", "100");
    if (query) params.set("q", query);
    if (division) params.set("division", division);
    if (sort) params.set("sort", sort);
    let ignore = false;
    api<StoreList>(`/api/v1/products?${params.toString()}`)
      .then((data) => {
        if (ignore) return;
        setItems(data.items.map(storeCardProduct));
        setMessage(data.items.length ? "" : "No published products match this search.");
      })
      .catch((error: Error) => {
        if (ignore) return;
        setItems([]);
        setMessage(error.message);
      });
    return () => {
      ignore = true;
    };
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
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </div>
        </div>
      </header>
      <section className="bg-white px-5 py-14 sm:px-8 lg:px-10">
        {message ? <p className="mx-auto mb-6 max-w-7xl text-sm text-ink/70">{message}</p> : null}
        <div className="mx-auto grid w-full max-w-7xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </section>
    </>
  );
}
