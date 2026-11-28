"use client";

import { FormEvent, useEffect, useState } from "react";

declare global {
  interface Window {
    Razorpay: new (options: {
      key: string;
      amount: number;
      currency: string;
      order_id: string;
      name: string;
      handler: (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void;
      modal: { ondismiss: () => void };
    }) => { open: () => void };
  }
}
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { api } from "@/lib/browser-api";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type CartItem = { id: string; name: string; quantity: number; unitPrice: number | null; lineTotal: number; slug: string; imageUrl?: string; variantLabel?: string };
type Cart = { items: CartItem[]; subtotal: number; discount: number; shipping: number; total: number; couponError?: string; coupon?: { code: string } | null };
type Address = { _id: string; fullName: string; line1: string; city: string; postalCode: string; isDefault?: boolean };
type Method = { id: "cod" | "online"; label: string; fee: number };

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };

function openRazorpay(orderId: string, payment: { keyId: string; orderId: string; amount: number; currency: string }) {
  return new Promise<void>((resolve, reject) => {
    const start = () => {
      const checkout = new window.Razorpay({
        key: payment.keyId,
        amount: payment.amount,
        currency: payment.currency,
        order_id: payment.orderId,
        name: "VEDORA CRUNCHY FOOD LLP",
        handler: (response: RazorpayResponse) => {
          api("/api/v1/payments/verify", {
            method: "POST",
            body: JSON.stringify({
              orderId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          }).then(() => resolve()).catch((error: Error) => reject(error));
        },
        modal: { ondismiss: () => reject(new Error("Payment was not completed.")) },
      });
      checkout.open();
    };
    if (window.Razorpay) {
      start();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = start;
    script.onerror = () => reject(new Error("The payment window could not be opened."));
    document.body.appendChild(script);
  });
}

function OrderTotals({ cart }: { cart: Cart }) {
  return (
    <div className="grid gap-1 text-sm text-forest">
      <p>Subtotal ₹{cart.subtotal}</p>
      {cart.coupon ? <p>{cart.coupon.code} applied. Discount ₹{cart.discount}.</p> : null}
      <p>Shipping ₹{cart.shipping}</p>
      <p className="font-display text-2xl">Total ₹{cart.total}</p>
      {cart.couponError ? <p>{cart.couponError}</p> : null}
    </div>
  );
}

function CouponBox({ applied, onApplied }: { applied?: string; onApplied: (cart: Cart) => void | Promise<void> }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");

  async function apply(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      const next = await api<Cart>("/api/v1/coupons/validate", { method: "POST", body: JSON.stringify({ code }) });
      setCode("");
      await onApplied(next);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That coupon could not be applied.");
    }
  }

  return (
    <form onSubmit={apply} className="grid gap-3 border border-beige bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <label className="text-sm text-forest">
        Coupon
        <input value={code} onChange={(event) => setCode(event.target.value)} placeholder={applied || "Enter a code"} className="mt-2 w-full border border-beige px-3 py-3" />
      </label>
      <button className="bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Apply</button>
      {message ? <p className="text-sm text-forest sm:col-span-2">{message}</p> : null}
    </form>
  );
}

function RazorpayMark() {
  return (
    <span className="inline-flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true">
        <rect width="32" height="32" rx="6" fill="#072654" />
        <path fill="#3395FF" d="M8 22.5 14.2 8h3.1L11.1 22.5H8Zm8.2 0 3.4-8.2h3.2l-1.5 3.6 4.2 4.6h-3.4l-2.6-3-1.2 3H16.2Z" />
      </svg>
      <span className="text-sm font-semibold tracking-tight text-[#072654]">Razorpay</span>
    </span>
  );
}

export function CartView() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [message, setMessage] = useState("");
  const [pendingRemove, setPendingRemove] = useState<CartItem | null>(null);

  async function load() {
    try {
      setCart(await api<Cart>("/api/v1/cart"));
    } catch (error) {
      const text = error instanceof Error ? error.message : "Sign in to view the cart.";
      if (text.toLowerCase().includes("authentication")) {
        router.replace("/login?next=/cart");
        return;
      }
      setMessage(text);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function change(item: CartItem, quantity: number) {
    const next = quantity <= 0
      ? await api<Cart>(`/api/v1/cart/items/${item.id}`, { method: "DELETE" })
      : await api<Cart>(`/api/v1/cart/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ quantity }) });
    setCart(next);
  }

  if (!cart) return <p className="text-ink/70">{message || "Loading the cart."}</p>;
  if (!cart.items.length) return <p className="text-ink/70">Your cart is empty. <Link href="/products" className="text-gold">Browse products</Link></p>;

  return (
    <div className="grid gap-8">
      {cart.items.map((item) => (
        <article key={item.id} className="flex flex-col gap-4 border border-beige bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 gap-4">
            {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-20 w-16 shrink-0 object-cover" /> : null}
            <div className="min-w-0">
              <h2 className="font-display text-2xl text-forest">{item.name}</h2>
              {item.variantLabel ? <p className="text-sm text-ink/70">{item.variantLabel}</p> : null}
              <div className="mt-3 flex items-center gap-2">
                <button type="button" onClick={() => item.quantity <= 1 ? setPendingRemove(item) : void change(item, item.quantity - 1).catch((error: Error) => setMessage(error.message))} className="h-10 w-10 border border-beige text-forest" aria-label={`Remove one ${item.name}`}>−</button>
                <span className="min-w-8 text-center text-sm">{item.quantity}</span>
                <button type="button" onClick={() => void change(item, item.quantity + 1).catch((error: Error) => setMessage(error.message))} className="h-10 w-10 border border-beige text-forest" aria-label={`Add one ${item.name}`}>+</button>
                <button type="button" onClick={() => setPendingRemove(item)} className="ml-2 text-sm text-forest">Remove</button>
              </div>
            </div>
          </div>
          <p className="text-forest">{item.unitPrice == null ? "Price to be confirmed" : `₹${item.lineTotal}`}</p>
        </article>
      ))}
      {message ? <p className="text-sm text-forest">{message}</p> : null}
      <CouponBox applied={cart.coupon?.code} onApplied={async (next) => setCart(next)} />
      <OrderTotals cart={cart} />
      <Link href="/checkout" className="inline-flex w-fit bg-forest px-5 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Checkout</Link>
      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title="Remove this item?"
        text={pendingRemove ? `${pendingRemove.name} will be taken out of the cart.` : ""}
        confirmLabel="Remove item"
        onClose={() => setPendingRemove(null)}
        onConfirm={() => {
          const item = pendingRemove;
          setPendingRemove(null);
          if (item) void change(item, 0).catch((error: Error) => setMessage(error.message));
        }}
      />
    </div>
  );
}

export function CheckoutView() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [addressId, setAddressId] = useState("");
  const [addressError, setAddressError] = useState("");
  const [methods, setMethods] = useState<Method[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "online">("cod");
  const [total, setTotal] = useState(0);
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [cart, setCart] = useState<Cart | null>(null);
  const [step, setStep] = useState(0);
  const [confirmPlace, setConfirmPlace] = useState(false);
  const [placed, setPlaced] = useState("");
  const steps = ["Address", "Delivery", "Payment", "Confirmation"];

  useEffect(() => {
    api<Cart>("/api/v1/cart").then(setCart).catch((error: Error) => {
      if (error.message.toLowerCase().includes("authentication")) router.replace("/login?next=/checkout");
      else setCart(null);
    });
  }, [router]);

  useEffect(() => {
    api<Address[]>("/api/v1/customer/addresses").then((items) => {
      setAddresses(items);
      const preferred = new URLSearchParams(window.location.search).get("address");
      const selected = items.find((item) => item._id === preferred) ?? items.find((item) => item.isDefault) ?? items[0];
      if (selected) setAddressId(selected._id);
    }).catch((error: Error) => setMessage(error.message));
  }, []);

  useEffect(() => {
    if (!addressId) return;
    api<Cart & { total: number; paymentMethods: Method[] }>("/api/v1/checkout/preview", {
      method: "POST",
      body: JSON.stringify({ addressId, paymentMethod }),
    }).then((preview) => {
      setCart(preview);
      setTotal(preview.total);
      setMethods(preview.paymentMethods);
      if (!preview.paymentMethods.some((method) => method.id === paymentMethod) && preview.paymentMethods[0]) {
        setPaymentMethod(preview.paymentMethods[0].id);
      }
    }).catch((error: Error) => setMessage(error.message));
  }, [addressId, paymentMethod]);

  async function place() {
    setConfirmPlace(false);
    setMessage("");
    if (!addressId) {
      setAddressError("Choose a saved address.");
      setStep(0);
      return;
    }
    try {
      const result = await api<{ order: { id: string; orderNumber: string }; payment: { keyId: string; orderId: string; amount: number; currency: string } | null }>("/api/v1/checkout/orders", {
        method: "POST",
        body: JSON.stringify({ addressId, paymentMethod, note }),
      });
      if (result.payment) await openRazorpay(result.order.id, result.payment);
      setPlaced(result.order.orderNumber);
      window.setTimeout(() => router.push(`/account/orders?placed=${result.order.orderNumber}`), reduceMotion ? 900 : 1800);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The order could not be placed.");
    }
  }

  const selectedAddress = addresses?.find((address) => address._id === addressId);
  const onlineReady = methods.some((method) => method.id === "online");

  function continueFromAddress(event: FormEvent) {
    event.preventDefault();
    if (!addressId) {
      setAddressError("Add an address before continuing.");
      return;
    }
    setAddressError("");
    setStep(1);
  }

  return (
    <div className="grid gap-6">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((label, index) => (
          <li key={label}>
            <button type="button" onClick={() => index < step && setStep(index)} className={`w-full border px-3 py-3 text-left text-[0.68rem] uppercase tracking-[0.14em] ${index === step ? "border-forest bg-forest text-cream" : "border-beige bg-white text-forest"}`}>
              {index + 1}. {label}
            </button>
          </li>
        ))}
      </ol>
      {step === 0 ? (
        <form onSubmit={continueFromAddress} className="border border-beige bg-white p-6">
          <h2 className="font-display text-3xl text-forest">Address</h2>
          {addresses === null ? <p className="mt-4 text-sm text-ink/70">Loading saved addresses.</p> : null}
          {addresses && addresses.length === 0 ? (
            <div className="mt-4">
              <p className="text-sm text-ink/70">You have no saved addresses yet.</p>
              <Link href="/account/addresses/new?next=/checkout" className="mt-4 inline-flex bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Add an address</Link>
              {addressError ? <p className="mt-3 text-sm text-[#dc2626]">{addressError}</p> : null}
            </div>
          ) : null}
          {addresses && addresses.length > 0 ? (
            <div className="mt-4">
              <p className="text-sm text-forest">Saved addresses</p>
              <div className="mt-2 grid gap-2">
                {addresses.map((address) => (
                  <label key={address._id} className={`flex gap-3 border p-3 text-sm text-forest ${addressId === address._id ? "border-forest" : "border-beige"}`}>
                    <input type="radio" name="saved-address" checked={addressId === address._id} onChange={() => { setAddressId(address._id); setAddressError(""); }} />
                    <span>{address.fullName}, {address.line1}, {address.city} {address.postalCode}{address.isDefault ? " · default" : ""}</span>
                  </label>
                ))}
              </div>
              {addressError ? <p className="mt-2 text-sm text-[#dc2626]">{addressError}</p> : null}
              <Link href="/account/addresses/new?next=/checkout" className="mt-4 inline-flex text-sm text-forest">Add an address</Link>
              <button className="mt-4 block bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Continue to delivery</button>
            </div>
          ) : null}
        </form>
      ) : null}
      {step === 1 ? (
        <section className="border border-beige bg-white p-6">
          <h2 className="font-display text-3xl text-forest">Delivery</h2>
          <p className="mt-4 text-sm text-ink/75">{selectedAddress ? `${selectedAddress.fullName}, ${selectedAddress.line1}, ${selectedAddress.city} ${selectedAddress.postalCode}` : "Choose an address first."}</p>
          <label className="mt-4 block text-sm text-forest">
            Note for the order
            <textarea value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} className="mt-2 w-full border border-beige px-3 py-3" />
          </label>
          <button type="button" onClick={() => setStep(2)} className="mt-4 bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Continue to payment</button>
        </section>
      ) : null}
      {step === 2 ? (
        <section className="border border-beige bg-white p-6">
          <h2 className="font-display text-3xl text-forest">Payment</h2>
          <div className="mt-4 grid gap-2">
            {methods.filter((method) => method.id === "cod").map((method) => (
              <label key={method.id} className="flex items-center gap-3 border border-beige p-3 text-sm text-forest">
                <input type="radio" name="payment" checked={paymentMethod === method.id} onChange={() => setPaymentMethod(method.id)} />
                Cash on delivery{method.fee ? ` · ₹${method.fee}` : ""}
              </label>
            ))}
            {onlineReady ? (
              <label className="flex items-center gap-3 border border-beige p-3 text-sm text-forest">
                <input type="radio" name="payment" checked={paymentMethod === "online"} onChange={() => setPaymentMethod("online")} />
                <span>Pay online with <RazorpayMark /></span>
              </label>
            ) : (
              <div className="flex items-center justify-between gap-3 border border-beige p-3 text-sm text-ink/60">
                <RazorpayMark />
                <span>Not switched on yet</span>
              </div>
            )}
          </div>
          <button type="button" onClick={() => setStep(3)} disabled={!methods.length} className="mt-4 bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream disabled:opacity-50">Continue to confirmation</button>
        </section>
      ) : null}
      {step === 3 ? (
        <section className="border border-beige bg-white p-6">
          <h2 className="font-display text-3xl text-forest">Confirmation</h2>
          <p className="mt-4 text-sm text-ink/75">{selectedAddress ? `${selectedAddress.fullName}, ${selectedAddress.city} ${selectedAddress.postalCode}` : ""}</p>
          <p className="mt-2 text-sm text-ink/75">{paymentMethod === "online" ? <RazorpayMark /> : "Cash on delivery"}</p>
          <div className="mt-4">
            <CouponBox applied={cart?.coupon?.code} onApplied={async (next) => setCart(next)} />
          </div>
          {cart ? <div className="mt-4"><OrderTotals cart={cart} /></div> : null}
          <p className="mt-4 text-forest">Payable ₹{total}</p>
          <button type="button" onClick={() => setConfirmPlace(true)} className="mt-4 w-full bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream sm:w-auto">Place order</button>
        </section>
      ) : null}
      {message ? <p className="text-sm text-forest">{message}</p> : null}
      <ConfirmDialog
        open={confirmPlace}
        title="Place this order?"
        text={`Confirm ${paymentMethod === "online" ? "online payment with Razorpay" : "cash on delivery"} for ₹${total}.`}
        confirmLabel="Place order"
        onClose={() => setConfirmPlace(false)}
        onConfirm={() => void place()}
      />
      {placed ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-cream px-6">
          <motion.div initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} className="text-center">
            <motion.svg viewBox="0 0 72 72" className="mx-auto h-20 w-20 text-forest" initial={reduceMotion ? false : { pathLength: 0 }} aria-hidden="true">
              <circle cx="36" cy="36" r="32" fill="none" stroke="currentColor" strokeWidth="2" />
              <motion.path d="M22 37.5 31.5 47 50 26" fill="none" stroke="#C79520" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" initial={reduceMotion ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, delay: 0.15 }} />
            </motion.svg>
            <h2 className="mt-6 font-display text-4xl text-forest">Order placed</h2>
            <p className="mt-2 text-ink/70">{placed}</p>
          </motion.div>
        </div>
      ) : null}
    </div>
  );
}
