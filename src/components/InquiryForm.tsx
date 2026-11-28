"use client";

import { FormEvent, useState } from "react";
import { validateInquiry, type DivisionChoice } from "@/lib/inquiry";
import { cn } from "@/lib/cn";

const inputClass =
  "w-full border border-beige bg-white px-4 py-3 text-base text-ink outline-none transition placeholder:text-ink/35 focus:border-gold";

type Status = "idle" | "loading" | "success" | "error";

export function InquiryForm({
  defaultDivision = "",
  defaultProduct = "",
  intent,
  id = "inquiry-form",
}: {
  defaultDivision?: DivisionChoice | "";
  defaultProduct?: string;
  intent?: string;
  id?: string;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [formKey, setFormKey] = useState(0);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      fullName: String(form.get("fullName") ?? ""),
      companyName: String(form.get("companyName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      country: String(form.get("country") ?? ""),
      division: String(form.get("division") ?? "") as DivisionChoice,
      product: String(form.get("product") ?? ""),
      quantity: String(form.get("quantity") ?? ""),
      message: String(form.get("message") ?? ""),
      website: String(form.get("website") ?? ""),
    };
    const result = validateInquiry(payload);
    setErrors(result.errors);
    if (!result.valid) {
      setStatus("idle");
      setMessage("Please complete the highlighted fields.");
      return;
    }

    setStatus("loading");
    setMessage("");
    try {
      const response = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.value),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        errors?: Record<string, string>;
      };
      if (!response.ok || !data.ok) {
        setErrors(data.errors ?? {});
        setMessage(data.message ?? "The inquiry could not be submitted. Please try again.");
        setStatus("error");
        return;
      }
      setStatus("success");
      setMessage("Thank you. Your inquiry has been received. The VEDORA team will review your requirements.");
    } catch {
      setStatus("error");
      setMessage("The inquiry could not be submitted. Please check your connection and try again.");
    }
  }

  if (status === "success") {
    return (
      <div className="border border-gold/50 bg-white p-8" role="status">
        <p className="text-[0.72rem] uppercase tracking-[0.2em] text-gold">Inquiry received</p>
        <p className="mt-4 font-display text-3xl text-forest">{message}</p>
        <button
          type="button"
          className="mt-6 min-h-12 bg-forest px-6 text-[0.72rem] font-medium uppercase tracking-[0.16em] text-cream"
          onClick={() => {
            setStatus("idle");
            setMessage("");
            setFormKey((value) => value + 1);
          }}
        >
          Send another inquiry
        </button>
      </div>
    );
  }

  return (
    <form key={formKey} id={id} onSubmit={onSubmit} noValidate className="relative border border-beige bg-white p-5 sm:p-8">
      {intent === "quote" ? (
        <p className="mb-5 text-[0.72rem] uppercase tracking-[0.2em] text-gold">Request a Quote</p>
      ) : null}
      {intent === "feedback" ? (
        <p className="mb-5 text-[0.72rem] uppercase tracking-[0.2em] text-gold">Share your experience</p>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Full Name" required error={errors.fullName}>
          <input name="fullName" required autoComplete="name" className={inputClass} aria-invalid={Boolean(errors.fullName)} />
        </Field>
        <Field label="Company Name" required error={errors.companyName}>
          <input name="companyName" required autoComplete="organization" className={inputClass} aria-invalid={Boolean(errors.companyName)} />
        </Field>
        <Field label="Email Address" required error={errors.email}>
          <input name="email" required type="email" autoComplete="email" className={inputClass} aria-invalid={Boolean(errors.email)} />
        </Field>
        <Field label="Phone Number" required error={errors.phone}>
          <input name="phone" required type="tel" autoComplete="tel" className={inputClass} aria-invalid={Boolean(errors.phone)} />
        </Field>
        <Field label="Country" required error={errors.country}>
          <input name="country" required autoComplete="country-name" className={inputClass} aria-invalid={Boolean(errors.country)} />
        </Field>
        <Field label="Interested Division" required error={errors.division}>
          <select name="division" required defaultValue={defaultDivision} className={cn(inputClass, "bg-white")} aria-invalid={Boolean(errors.division)}>
            <option value="">Select a division</option>
            <option value="naturals">VEDORA NATURALS</option>
            <option value="nutrition">VEDORA NUTRITION</option>
            <option value="both">Both</option>
          </select>
        </Field>
        <Field label="Product of Interest" error={errors.product}>
          <input name="product" defaultValue={defaultProduct} className={inputClass} />
        </Field>
        <Field label="Estimated Quantity" error={errors.quantity}>
          <input name="quantity" className={inputClass} placeholder="Trial or bulk quantity" />
        </Field>
      </div>
      <div className="mt-5">
        <Field label="Message" required error={errors.message}>
          <textarea name="message" required rows={5} className={inputClass} aria-invalid={Boolean(errors.message)} />
        </Field>
      </div>
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {message ? (
        <p className="mt-4 text-sm text-[#8a3418]" role="alert">
          {message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={status === "loading"}
        className="mt-6 min-h-12 bg-forest px-7 text-[0.72rem] font-medium uppercase tracking-[0.16em] text-cream transition hover:bg-botanical disabled:cursor-wait disabled:opacity-70"
      >
        {status === "loading" ? "Sending…" : "Submit Inquiry"}
      </button>
    </form>
  );
}

function Field({
  label,
  error,
  required = false,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-[0.68rem] font-medium uppercase tracking-[0.16em] text-forest/70">
        {label}
        {required ? <span className="text-[#dc2626]" aria-hidden="true"> *</span> : null}
      </span>
      <span className="mt-2 block">{children}</span>
      {error ? <span className="mt-1.5 block text-sm text-[#8a3418]">{error}</span> : null}
    </label>
  );
}
