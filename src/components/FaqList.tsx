"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/browser-api";

type Faq = { _id: string; question: string; answer: string };

export function FaqList() {
  const [items, setItems] = useState<Faq[]>([]);
  useEffect(() => {
    api<Faq[]>("/api/v1/faqs").then(setItems).catch(() => setItems([]));
  }, []);
  if (!items.length) return null;
  return (
    <section className="bg-cream px-4 pb-20 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <h2 className="font-display text-2xl text-forest">Questions</h2>
        <div className="mt-6 grid gap-4">
          {items.map((item) => (
            <article key={item._id} className="border border-beige bg-white p-5">
              <h3 className="text-forest">{item.question}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink/75">{item.answer}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
