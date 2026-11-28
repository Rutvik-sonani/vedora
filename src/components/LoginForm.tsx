"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/browser-api";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [debugCode, setDebugCode] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function sendCode(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const data = await api<{ debugCode?: string }>("/api/v1/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ phone, countryCode: "91" }),
      });
      setDebugCode(data.debugCode ?? "");
      setStep("code");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The code could not be sent.");
    } finally {
      setPending(false);
    }
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const profile = await api<{ profileComplete: boolean }>("/api/v1/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ phone, countryCode: "91", code, fullName, email }),
      });
      router.push(profile.profileComplete ? "/account" : "/account");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That code could not be verified.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={step === "phone" ? sendCode : verify} className="mx-auto max-w-md border border-beige bg-white p-8">
      <p className="text-[0.72rem] uppercase tracking-[0.22em] text-gold">Customer account</p>
      <h1 className="mt-3 font-display text-4xl text-forest">Sign in with your phone</h1>
      <label className="mt-6 block text-sm text-forest">
        Phone number
        <input value={phone} onChange={(event) => setPhone(event.target.value)} required inputMode="tel" className="mt-2 w-full border border-beige px-3 py-3" placeholder="98XXXXXXXX" />
      </label>
      {step === "code" ? (
        <>
          <label className="mt-4 block text-sm text-forest">
            Verification code
            <input value={code} onChange={(event) => setCode(event.target.value)} required inputMode="numeric" className="mt-2 w-full border border-beige px-3 py-3" />
          </label>
          <label className="mt-4 block text-sm text-forest">
            Full name
            <input value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-2 w-full border border-beige px-3 py-3" />
          </label>
          <label className="mt-4 block text-sm text-forest">
            Email
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" className="mt-2 w-full border border-beige px-3 py-3" />
          </label>
          {debugCode ? <p className="mt-4 text-sm text-ink/70">Development code: {debugCode}. Fast2SMS is not configured yet.</p> : null}
        </>
      ) : null}
      {message ? <p className="mt-4 text-sm text-forest">{message}</p> : null}
      <button type="submit" disabled={pending} className="mt-6 w-full bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.18em] text-cream disabled:opacity-60">
        {pending ? "Please wait" : step === "phone" ? "Continue" : "Verify and continue"}
      </button>
    </form>
  );
}
