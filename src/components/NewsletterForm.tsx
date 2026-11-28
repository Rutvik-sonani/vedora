"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/browser-api";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage("Enter a valid email address.");
      return;
    }
    if (!consent) {
      setMessage("Please confirm you want these updates.");
      return;
    }
    try {
      await api("/api/v1/newsletter/subscribe", { method: "POST", body: JSON.stringify({ email }) });
      setEmail("");
      setConsent(false);
      setMessage("You are subscribed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The subscription could not be saved.");
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 max-w-xs">
      <label className="block text-sm text-cream/80">
        Email updates
        <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required className="mt-2 w-full border border-cream/30 bg-transparent px-3 py-3 text-cream" />
      </label>
      <label className="mt-3 flex items-start gap-2 text-sm text-cream/80">
        <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" />
        Send me news from VEDORA.
      </label>
      {message ? <p className="mt-2 text-sm text-gold">{message}</p> : null}
      <button className="mt-3 border border-gold px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Subscribe</button>
    </form>
  );
}
