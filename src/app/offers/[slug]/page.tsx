"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "@/lib/browser-api";

type Offer = {
  id: string;
  title: string;
  description?: string;
  terms?: string;
  offerType: string;
  bannerUrl?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  couponCode?: string;
  minimumCartValue?: number;
  minimumQuantity?: number;
  firstOrderOnly?: boolean;
  paymentMethods?: string[];
  postalCodes?: string[];
  products?: { name?: string }[];
  divisions?: { name?: string }[];
};

export default function OfferPage() {
  const params = useParams<{ slug: string }>();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    api<Offer>(`/api/v1/offers/${params.slug}`).then(setOffer).catch((error: Error) => setMessage(error.message));
  }, [params.slug]);

  return (
    <section className="bg-cream px-4 pb-20 pt-32 sm:px-8 sm:pt-36">
      <div className="mx-auto max-w-3xl">
        <Link href="/offers" className="text-sm text-gold">All offers</Link>
        {!offer ? <p className="mt-8 text-ink/70">{message || "Loading this offer."}</p> : null}
        {offer ? (
          <article className="mt-6 border border-beige bg-white">
            {offer.bannerUrl ? <img src={offer.bannerUrl} alt="" className="h-56 w-full object-cover" /> : null}
            <div className="p-6 sm:p-8">
              <p className="text-[0.68rem] uppercase tracking-[0.16em] text-gold">{offer.offerType.replaceAll("_", " ")}</p>
              <h1 className="mt-2 font-display text-4xl text-forest sm:text-5xl">{offer.title}</h1>
              {offer.description ? <p className="mt-4 leading-relaxed text-ink/75">{offer.description}</p> : null}
              {offer.couponCode ? <p className="mt-4 text-sm text-forest">Use code {offer.couponCode} at checkout.</p> : null}
              <ul className="mt-4 grid gap-1 text-sm text-ink/75">
                <li>{offer.products?.length ? `Products: ${offer.products.map((item) => item.name).filter(Boolean).join(", ")}` : "Products: every published product"}</li>
                <li>{offer.divisions?.length ? `Divisions: ${offer.divisions.map((item) => item.name).filter(Boolean).join(", ")}` : "Divisions: both divisions"}</li>
                <li>{offer.minimumCartValue ? `Order amount: ₹${offer.minimumCartValue} or more` : "Order amount: any total"}</li>
                <li>{offer.minimumQuantity ? `Quantity: ${offer.minimumQuantity} or more eligible items` : "Quantity: any number of items"}</li>
                <li>{offer.firstOrderOnly ? "Customers: first order only" : "Customers: any order"}</li>
                <li>{offer.paymentMethods?.length ? `Payment: ${offer.paymentMethods.map((method) => method === "cod" ? "cash on delivery" : "online payment").join(" or ")}` : "Payment: cash on delivery or online"}</li>
                <li>{offer.postalCodes?.length ? `Pincodes: ${offer.postalCodes.join(", ")}` : "Pincodes: every delivery area"}</li>
              </ul>
              <p className="mt-3 text-sm text-ink/60">
                {offer.startsAt ? `Starts ${new Date(offer.startsAt).toLocaleString("en-IN")}` : "Open now"}
                {offer.endsAt ? ` · Ends ${new Date(offer.endsAt).toLocaleString("en-IN")}` : ""}
              </p>
              <h2 className="mt-8 font-display text-3xl text-forest">Terms and conditions</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/75">{offer.terms?.trim() || "This offer follows the published price and the code rules shown at checkout."}</p>
            </div>
          </article>
        ) : null}
      </div>
    </section>
  );
}
