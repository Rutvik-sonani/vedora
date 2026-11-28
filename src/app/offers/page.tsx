"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { api } from "@/lib/browser-api";

type Offer = { _id: string; slug: string; title: string; description?: string; offerType: string; bannerUrl?: string; endsAt?: string };

export default function OffersPage() {
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    api<Offer[]>("/api/v1/offers").then(setOffers).catch((error: Error) => setMessage(error.message));
  }, []);
  return (
    <section className="bg-cream px-4 pb-20 pt-32 sm:px-8 sm:pt-36">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-4xl text-forest sm:text-5xl">Offers</h1>
        <p className="mt-4 max-w-xl text-ink/70">Current offers from VEDORA. Open an offer to read the terms before you use it.</p>
        {message ? <p className="mt-4 text-sm text-forest">{message}</p> : null}
        {!offers ? <p className="mt-8 text-ink/70">Loading offers.</p> : null}
        {offers && offers.length === 0 ? <p className="mt-8 text-ink/70">Published offers will appear here.</p> : null}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {offers?.map((offer) => (
            <article key={offer._id} className="flex flex-col border border-beige bg-white">
              {offer.bannerUrl ? <img src={offer.bannerUrl} alt="" className="h-40 w-full object-cover" /> : <div className="h-2 bg-gold" />}
              <div className="flex flex-1 flex-col p-6">
                <p className="text-[0.68rem] uppercase tracking-[0.16em] text-gold">{offer.offerType.replaceAll("_", " ")}</p>
                <h2 className="mt-2 font-display text-3xl text-forest">{offer.title}</h2>
                {offer.description ? <p className="mt-3 flex-1 text-sm leading-relaxed text-ink/75">{offer.description}</p> : <span className="flex-1" />}
                {offer.endsAt ? <p className="mt-3 text-sm text-ink/60">Ends {new Date(offer.endsAt).toLocaleDateString("en-IN")}</p> : null}
                <Link href={`/offers/${offer.slug}`} className="mt-5 inline-flex items-center gap-2 text-[0.72rem] uppercase tracking-[0.16em] text-forest">
                  Explore offer
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.25} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
