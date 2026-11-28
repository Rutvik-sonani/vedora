"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { api } from "@/lib/browser-api";
import { openCartPreview, type PreviewCart } from "./CartPreview";
import { cn } from "@/lib/cn";

type CartLine = PreviewCart["items"][number] & { slug?: string; variantId?: string | null; available?: number };

const CART_EVENT = "vedora-cart-sync";
let sessionRequest: Promise<boolean> | null = null;
let cartRequest: Promise<PreviewCart | null> | null = null;

function sessionState() {
  sessionRequest ??= api("/api/v1/customer/profile").then(() => true).catch(() => false);
  return sessionRequest;
}

function rememberCart(cart: PreviewCart) {
  cartRequest = Promise.resolve(cart);
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: cart }));
}

function currentCart() {
  cartRequest ??= api<PreviewCart>("/api/v1/cart").catch(() => null);
  return cartRequest;
}

function matchingLine(cart: PreviewCart | null, slug: string, variantId?: string) {
  return (cart?.items as CartLine[] | undefined)?.find((item) => item.slug === slug && String(item.variantId ?? "") === String(variantId ?? ""));
}

type Variant = { id: string; label: string; currentPrice: number | null; available: number };

export function ProductOffer({
  slug,
  commerce,
  price,
  compareAt,
  weight,
  available,
  variants,
}: {
  slug: string;
  commerce: boolean;
  price: number | null;
  compareAt?: number | null;
  weight?: string;
  available: number;
  variants: Variant[];
}) {
  const packs = variants.filter((item) => item.id);
  const [variantId, setVariantId] = useState(packs[0]?.id ?? "");
  const selected = packs.find((item) => item.id === variantId);
  const activePrice = selected ? selected.currentPrice : price;
  const activeStock = selected ? selected.available : available;
  const canBuy = commerce && activePrice != null;

  return (
    <div className="mt-4">
      <p className="text-lg text-forest">
        {activePrice == null ? "Price on request" : (
          <>
            {compareAt != null && !selected ? <span className="mr-2 text-ink/45 line-through">₹{compareAt}</span> : null}
            ₹{activePrice}
          </>
        )}
      </p>
      {weight ? <p className="mt-1 text-sm text-ink/70">{weight}</p> : null}
      {canBuy && packs.length > 1 ? (
        <div className="mt-5">
          <p className="text-sm text-forest">Pack size</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Pack size">
            {packs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={item.id === variantId}
                onClick={() => setVariantId(item.id)}
                className={cn("border px-4 py-3 text-sm", item.id === variantId ? "border-forest bg-forest text-cream" : "border-beige bg-white text-forest")}
              >
                {item.label}{item.currentPrice != null ? ` · ₹${item.currentPrice}` : ""}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {activeStock < 1 ? <p className="mt-3 text-sm text-ink/70">Out of stock</p> : null}
      {canBuy || activeStock < 1 ? <AddToCartControl slug={slug} variantId={packs.length ? variantId : undefined} available={activeStock} className="mt-6" /> : null}
    </div>
  );
}

export function AddToCartControl({ slug, variantId, available, compact = false, className = "" }: { slug: string; variantId?: string; available?: number; compact?: boolean; className?: string }) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(0);
  const [lineId, setLineId] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const soldOut = available != null && available < 1;

  function apply(cart: PreviewCart | null) {
    const line = matchingLine(cart, slug, variantId);
    setQuantity(line?.quantity ?? 0);
    setLineId(line?.id ?? "");
  }

  useEffect(() => {
    let ignore = false;
    sessionState().then((signedIn) => {
      if (ignore || !signedIn) return;
      return currentCart().then((cart) => { if (!ignore && cart) apply(cart); });
    }).catch(() => undefined);
    const onCart = (event: Event) => apply((event as CustomEvent<PreviewCart>).detail);
    window.addEventListener(CART_EVENT, onCart);
    return () => {
      ignore = true;
      window.removeEventListener(CART_EVENT, onCart);
    };
  }, [slug, variantId]);

  async function send(run: () => Promise<PreviewCart>, preview: boolean) {
    setMessage("");
    setPending(true);
    try {
      const signedIn = await sessionState();
      if (!signedIn) {
        router.push(`/login?next=/products/${slug}`);
        return;
      }
      const cart = await run();
      rememberCart(cart);
      apply(cart);
      if (preview) openCartPreview(cart);
    } catch (error) {
      const text = error instanceof Error ? error.message : "This product could not be added.";
      if (text.toLowerCase().includes("authentication")) {
        sessionRequest = Promise.resolve(false);
        router.push(`/login?next=/products/${slug}`);
        return;
      }
      setMessage(text);
    } finally {
      setPending(false);
    }
  }

  function add() {
    void send(() => api<PreviewCart>("/api/v1/cart/items", { method: "POST", body: JSON.stringify({ slug, quantity: 1, variantId }) }), true);
  }

  function change(next: number) {
    if (!lineId) {
      add();
      return;
    }
    void send(() => next < 1
      ? api<PreviewCart>(`/api/v1/cart/items/${lineId}`, { method: "DELETE" })
      : api<PreviewCart>(`/api/v1/cart/items/${lineId}`, { method: "PATCH", body: JSON.stringify({ quantity: next }) }), false);
  }

  const buttonClass = compact
    ? "inline-flex min-h-11 w-full items-center justify-center bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream disabled:cursor-not-allowed disabled:opacity-50"
    : "inline-flex min-h-12 items-center justify-center bg-forest px-5 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream disabled:cursor-not-allowed disabled:opacity-50";
  const soldOutClass = compact
    ? "inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center border border-beige bg-beige px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest/70"
    : "inline-flex min-h-12 cursor-not-allowed items-center justify-center border border-beige bg-beige px-5 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest/70";
  const stepperClass = compact
    ? "flex h-11 w-full items-center justify-between border border-forest bg-white text-forest"
    : "inline-flex h-12 items-center border border-forest bg-white text-forest";

  return (
    <div className={className}>
      {soldOut ? (
        <button type="button" disabled className={soldOutClass}>Out of stock</button>
      ) : quantity > 0 ? (
        <div className={stepperClass} role="group" aria-label="Quantity">
          <button type="button" aria-label="Decrease quantity" disabled={pending} onClick={() => change(quantity - 1)} className="inline-flex h-full w-11 items-center justify-center disabled:opacity-50">
            <Minus className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <span className="min-w-8 text-center text-sm">{quantity}</span>
          <button type="button" aria-label="Increase quantity" disabled={pending || (available != null && quantity >= available)} onClick={() => change(quantity + 1)} className="inline-flex h-full w-11 items-center justify-center disabled:opacity-50">
            <Plus className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      ) : (
        <button type="button" disabled={pending} onClick={add} className={buttonClass}>Add to cart</button>
      )}
      {message ? <p className="mt-2 text-sm text-ink/70">{message}</p> : null}
    </div>
  );
}
