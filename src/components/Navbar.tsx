"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, User, X } from "lucide-react";
import { navLinks } from "@/data/site";
import { api } from "@/lib/browser-api";
import { cn } from "@/lib/cn";
import { ButtonLink } from "./ButtonLink";
import { LogoLink } from "./Logo";

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const photoHero = pathname === "/naturals" || pathname === "/nutrition";
  const solid = scrolled || open;
  const light = photoHero && !solid;
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const accountHref = signedIn === false ? "/login" : "/account";

  useEffect(() => {
    let ignore = false;
    function load() {
      api<{ fullName: string }>("/api/v1/customer/profile")
        .then(() => { if (!ignore) setSignedIn(true); })
        .catch(() => { if (!ignore) setSignedIn(false); });
    }
    load();
    window.addEventListener("vedora-session", load);
    return () => {
      ignore = true;
      window.removeEventListener("vedora-session", load);
    };
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition duration-300",
        solid ? "border-b border-gold/25 bg-cream/95 backdrop-blur-md" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-[4.5rem] w-full max-w-7xl items-center justify-between gap-2 px-4 sm:h-[5.25rem] sm:gap-4 sm:px-8 lg:px-10">
        <LogoLink />
        <nav className="hidden items-center gap-4 xl:gap-6 lg:flex" aria-label="Primary">
          {navLinks.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "text-[0.68rem] font-medium uppercase tracking-[0.14em] transition xl:text-[0.72rem] xl:tracking-[0.16em]",
                  light ? "text-cream/85 hover:text-cream" : "text-forest/75 hover:text-forest",
                  active && "text-gold",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3">
          <Link href={accountHref} className={cn("inline-flex h-10 w-10 items-center justify-center border sm:h-11 sm:w-11", signedIn ? "border-forest bg-forest text-cream" : light ? "border-cream/40 text-cream" : "border-forest/20 text-forest")} aria-label={signedIn ? "My account" : signedIn === false ? "Sign in" : "Account"}>
            <User strokeWidth={1.25} />
          </Link>
          {signedIn ? (
            <Link href="/cart" className={cn("inline-flex h-10 w-10 items-center justify-center border sm:h-11 sm:w-11", light ? "border-cream/40 text-cream" : "border-forest/20 text-forest")} aria-label="Cart">
              <ShoppingBag strokeWidth={1.25} />
            </Link>
          ) : null}
          <ButtonLink href="/contact?intent=quote" variant="gold" className="hidden min-h-11 whitespace-nowrap px-4 md:inline-flex">
            Request a Quote
          </ButtonLink>
          <button
            type="button"
            className={cn(
              "inline-flex h-10 w-10 items-center justify-center border sm:h-11 sm:w-11 lg:hidden",
              light ? "border-cream/40 text-cream" : "border-forest/20 text-forest",
            )}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
            {open ? <X strokeWidth={1.25} /> : <Menu strokeWidth={1.25} />}
          </button>
        </div>
      </div>
    </header>
    {open ? (
      <div id="mobile-menu" className="fixed inset-0 top-[4.5rem] z-40 overflow-y-auto bg-cream sm:top-[5.25rem] lg:hidden">
        <nav className="flex flex-col px-6 py-6" aria-label="Mobile">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="border-b border-beige py-4 font-display text-3xl text-forest"
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-6 flex flex-col gap-3">
            {signedIn !== false ? (
              <Link href="/account" className="font-display text-3xl text-forest">{signedIn ? "My account" : "Account"}</Link>
            ) : (
              <>
                <Link href="/login" className="font-display text-3xl text-forest">Sign in</Link>
                <Link href="/register" className="font-display text-3xl text-forest">Create account</Link>
              </>
            )}
          </div>
          <ButtonLink href="/contact?intent=quote" variant="gold" className="mt-8">
            Request a Quote
          </ButtonLink>
        </nav>
      </div>
    ) : null}
    </>
  );
}
