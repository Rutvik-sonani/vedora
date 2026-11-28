"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export type PreviewCart = {
  items: { id: string; name: string; quantity: number; lineTotal: number; unitPrice: number | null; variantLabel?: string }[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  coupon?: { code: string } | null;
};

export function openCartPreview(cart: PreviewCart) {
  window.dispatchEvent(new CustomEvent("vedora-cart-preview", { detail: cart }));
}

export function CartPreview() {
  const [cart, setCart] = useState<PreviewCart | null>(null);

  useEffect(() => {
    const onOpen = (event: Event) => {
      setCart((event as CustomEvent<PreviewCart>).detail);
    };
    window.addEventListener("vedora-cart-preview", onOpen);
    return () => window.removeEventListener("vedora-cart-preview", onOpen);
  }, []);

  useEffect(() => {
    if (!cart) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCart(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cart]);

  if (!cart) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-forest/40" role="dialog" aria-modal="true" aria-label="Cart preview">
      <button type="button" className="h-full flex-1" aria-label="Close cart preview" onClick={() => setCart(null)} />
      <aside className="h-full w-full max-w-md overflow-y-auto bg-cream p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-3xl text-forest">Added to cart</h2>
          <button type="button" onClick={() => setCart(null)} className="text-sm uppercase tracking-[0.14em] text-forest">Close</button>
        </div>
        <div className="mt-6 grid gap-4">
          {cart.items.map((item) => (
            <article key={item.id} className="border border-beige bg-white p-4">
              <h3 className="text-forest">{item.name}</h3>
              <p className="mt-1 text-sm text-ink/70">Qty {item.quantity}{item.variantLabel ? ` · ${item.variantLabel}` : ""}</p>
              <p className="mt-2 text-sm text-forest">{item.unitPrice == null ? "Price to be confirmed" : `₹${item.lineTotal}`}</p>
            </article>
          ))}
        </div>
        <p className="mt-6 text-forest">Total ₹{cart.total}</p>
        <div className="mt-6 flex flex-col gap-3">
          <Link href="/cart" className="inline-flex justify-center bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">View cart</Link>
          <button type="button" onClick={() => setCart(null)} className="border border-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Continue browsing</button>
        </div>
      </aside>
    </div>
  );
}
