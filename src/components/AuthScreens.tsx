"use client";

import { FormEvent, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/browser-api";
import { clearPendingOtp, readPendingOtp, safeReturnPath, savePendingOtp, type AuthIntent, type PendingOtp } from "@/lib/auth-pending";

const fieldClass = "mt-2 w-full border border-beige bg-white px-3 py-3 text-ink outline-none focus:border-gold";

function digitsOnly(value: string) {
  return value.replace(/\D/g, "");
}

function AuthFrame({
  eyebrow,
  title,
  text,
  children,
}: {
  eyebrow: string;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <section className="bg-cream px-4 pb-20 pt-32 sm:px-8 sm:pb-24 sm:pt-36">
      <div className="mx-auto grid w-full max-w-6xl items-start gap-12 lg:grid-cols-2">
        <div>
          <p className="text-[0.72rem] font-medium uppercase tracking-[0.28em] text-gold">{eyebrow}</p>
          <h1 className="mt-3 font-display text-5xl font-medium leading-tight text-forest sm:text-6xl">{title}</h1>
          <p className="mt-5 max-w-md leading-relaxed text-ink/75">{text}</p>
        </div>
        <div className="border border-beige bg-white p-6 sm:p-8">{children}</div>
      </div>
    </section>
  );
}

export function SignInScreen({ returnTo }: { returnTo?: string }) {
  const router = useRouter();
  useEffect(() => {
    api("/api/v1/customer/profile").then(() => router.replace("/account")).catch(() => undefined);
  }, [router]);
  return (
    <AuthFrame
      eyebrow="Customer account"
      title="Sign in"
      text="Use the mobile number on your VEDORA account. The next page asks for the 6-digit code sent by SMS."
    >
      <PhoneStep intent="signin" returnTo={safeReturnPath(returnTo)} />
      <p className="mt-6 text-sm text-ink/70">
        New to VEDORA?{" "}
        <Link href="/register" className="text-forest underline decoration-gold underline-offset-4">
          Create an account
        </Link>
      </p>
    </AuthFrame>
  );
}

export function SignUpScreen({ returnTo }: { returnTo?: string }) {
  return (
    <AuthFrame
      eyebrow="Customer account"
      title="Create an account"
      text="Add your name, email, and mobile number. You will confirm the number on the next page before the account is opened."
    >
      <PhoneStep intent="signup" returnTo={safeReturnPath(returnTo)} />
      <p className="mt-6 text-sm text-ink/70">
        Already have an account?{" "}
        <Link href="/login" className="text-forest underline decoration-gold underline-offset-4">
          Sign in
        </Link>
      </p>
    </AuthFrame>
  );
}

function PhoneStep({ intent, returnTo }: { intent: AuthIntent; returnTo: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const national = digitsOnly(phone);
    if (national.length < 10) {
      setMessage("Enter a 10-digit mobile number.");
      return;
    }
    setPending(true);
    setMessage("");
    try {
      const data = await api<{ debugCode?: string; retryAfterSeconds: number; phone: string }>("/api/v1/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ phone: national, countryCode: "91" }),
      });
      savePendingOtp({
        intent,
        phone: data.phone || national,
        fullName: intent === "signup" ? fullName.trim() : "",
        email: intent === "signup" ? email.trim() : "",
        debugCode: data.debugCode ?? "",
        retryAfterSeconds: data.retryAfterSeconds ?? 60,
        sentAt: Date.now(),
        returnTo,
      });
      router.push("/verify");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The code could not be sent.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {intent === "signup" ? (
        <>
          <label className="block text-sm text-forest">
            Full name
            <input value={fullName} onChange={(event) => setFullName(event.target.value)} required autoComplete="name" className={fieldClass} />
          </label>
          <label className="mt-4 block text-sm text-forest">
            Email
            <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required autoComplete="email" className={fieldClass} />
          </label>
        </>
      ) : null}
      <label className="mt-4 block text-sm text-forest">
        Mobile number
        <input value={phone} onChange={(event) => setPhone(event.target.value)} required inputMode="tel" autoComplete="tel" placeholder="98XXXXXXXX" className={fieldClass} />
      </label>
      {message ? <p className="mt-4 text-sm text-forest">{message}</p> : null}
      <button type="submit" disabled={pending} className="mt-6 w-full bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.18em] text-cream disabled:opacity-60">
        {pending ? "Please wait" : "Continue"}
      </button>
    </form>
  );
}

export function OtpScreen() {
  const router = useRouter();
  const [pendingAuth, setPendingAuth] = useState<PendingOtp | null>(null);
  const [ready, setReady] = useState(false);
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const stored = readPendingOtp();
    setPendingAuth(stored);
    setReady(true);
    if (stored) {
      const elapsed = Math.floor((Date.now() - stored.sentAt) / 1000);
      setSecondsLeft(Math.max(0, stored.retryAfterSeconds - elapsed));
    }
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  function writeDigit(index: number, value: string) {
    const clean = digitsOnly(value);
    if (clean.length > 1) {
      const next = clean.slice(0, 6).split("");
      const filled = ["", "", "", "", "", ""];
      next.forEach((digit, offset) => {
        if (offset < 6) filled[offset] = digit;
      });
      setDigits(filled);
      inputs.current[Math.min(next.length, 5)]?.focus();
      return;
    }
    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (clean && index < 5) inputs.current[index + 1]?.focus();
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    if (!pendingAuth) return;
    const code = digits.join("");
    if (code.length !== 6) {
      setMessage("Enter the 6-digit code.");
      return;
    }
    setPending(true);
    setMessage("");
    try {
      await api("/api/v1/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          phone: pendingAuth.phone,
          countryCode: "91",
          code,
          fullName: pendingAuth.fullName,
          email: pendingAuth.email,
        }),
      });
      clearPendingOtp();
      window.dispatchEvent(new Event("vedora-session"));
      router.push(pendingAuth.returnTo || "/account");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That code could not be verified.");
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    if (!pendingAuth || secondsLeft > 0) return;
    setMessage("");
    try {
      const data = await api<{ debugCode?: string; retryAfterSeconds: number }>("/api/v1/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ phone: pendingAuth.phone, countryCode: "91" }),
      });
      const next = { ...pendingAuth, debugCode: data.debugCode ?? "", retryAfterSeconds: data.retryAfterSeconds ?? 60, sentAt: Date.now() };
      savePendingOtp(next);
      setPendingAuth(next);
      setSecondsLeft(next.retryAfterSeconds);
      setDigits(["", "", "", "", "", ""]);
      inputs.current[0]?.focus();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The code could not be sent again.");
    }
  }

  if (!ready) return <section className="bg-cream px-5 pb-24 pt-36" />;
  if (!pendingAuth) {
    return (
      <AuthFrame eyebrow="Verification" title="Start from sign in" text="Request a code from the sign-in or sign-up page. This page opens after that request.">
        <Link href="/login" className="inline-flex bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.18em] text-cream">
          Go to sign in
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      eyebrow="Verification"
      title="Enter the code"
      text={pendingAuth.debugCode
        ? `Enter the 6-digit code for ${pendingAuth.phone}. It expires in 5 minutes. Fast2SMS is not configured yet, so the code is shown on this page.`
        : `Enter the 6-digit code sent to ${pendingAuth.phone}. It expires in 5 minutes.`}
    >
      <form onSubmit={verify}>
        <p className="text-sm text-ink/70">{pendingAuth.intent === "signup" ? "Creating your account" : "Signing in"}</p>
        <p className="mt-4 text-sm text-forest">Verification code <span className="text-[#dc2626]" aria-hidden="true">*</span></p>
        <div className="mt-5 grid grid-cols-6 gap-1.5 sm:gap-2">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(node) => {
                inputs.current[index] = node;
              }}
              value={digit}
              onChange={(event) => writeDigit(index, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Backspace" && !digits[index] && index > 0) inputs.current[index - 1]?.focus();
              }}
              inputMode="numeric"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              aria-label={`Digit ${index + 1}`}
              className="h-12 min-w-0 border border-beige text-center font-display text-xl text-forest outline-none focus:border-gold sm:h-14 sm:text-2xl"
            />
          ))}
        </div>
        {pendingAuth.debugCode ? (
          <p className="mt-4 border border-gold/40 bg-cream px-3 py-3 text-sm text-ink/80">
            Development code: <span className="font-medium text-forest">{pendingAuth.debugCode}</span>. This is not an SMS.
          </p>
        ) : null}
        {message ? <p className="mt-4 text-sm text-forest">{message}</p> : null}
        <button type="submit" disabled={pending} className="mt-6 w-full bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.18em] text-cream disabled:opacity-60">
          {pending ? "Please wait" : "Verify and continue"}
        </button>
        <div className="mt-4 flex items-center justify-between gap-3 text-sm">
          <button type="button" onClick={() => void resend()} disabled={secondsLeft > 0} className="text-forest underline decoration-gold underline-offset-4 disabled:no-underline disabled:opacity-50">
            {secondsLeft > 0 ? `Resend in ${secondsLeft}s` : "Resend code"}
          </button>
          <Link href={pendingAuth.intent === "signup" ? "/register" : "/login"} className="text-forest underline decoration-gold underline-offset-4">
            Change number
          </Link>
        </div>
        <p className="mt-3 text-sm text-ink/60">Another code can be requested after the timer. Repeated requests to the same number are limited.</p>
      </form>
    </AuthFrame>
  );
}
