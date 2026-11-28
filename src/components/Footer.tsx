"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { company, footerExplore } from "@/data/site";
import { api } from "@/lib/browser-api";
import type { StoreList } from "@/lib/store-api";
import { LogoLink } from "./Logo";
import { NewsletterForm } from "./NewsletterForm";

export function Footer() {
  const [links, setLinks] = useState<{ naturals: { href: string; label: string }[]; nutrition: { href: string; label: string }[] }>({ naturals: [], nutrition: [] });

  useEffect(() => {
    api<StoreList>("/api/v1/products?limit=100&sort=name")
      .then((data) => {
        const column = (slug: string) => data.items
          .filter((item) => item.division?.slug === slug)
          .map((item) => ({ href: `/products/${item.slug}`, label: item.name }));
        setLinks({ naturals: column("naturals"), nutrition: column("nutrition") });
      })
      .catch(() => setLinks({ naturals: [], nutrition: [] }));
  }, []);
  return (
    <footer className="bg-forest text-cream">
      <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 py-16 sm:px-8 md:grid-cols-2 lg:grid-cols-4 lg:px-10">
        <div>
          <LogoLink size="footer" />
          <p className="mt-6 max-w-xs text-sm leading-relaxed text-cream/75">
            Nature-inspired food and nutritional ingredients for evolving needs.
          </p>
          <address className="mt-6 space-y-1 text-sm not-italic leading-relaxed text-cream/80">
            {company.addressLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </address>
          <div className="mt-4 space-y-2 text-sm">
            <a href={`tel:${company.phoneHref}`} className="block text-cream/80 hover:text-cream">
              {company.phone}
            </a>
            {company.emails.map((email) => (
              <a key={email} href={`mailto:${email}`} className="block break-all text-cream/80 hover:text-cream">
                {email}
              </a>
            ))}
            <a href={company.instagram} target="_blank" rel="noreferrer" className="block text-cream/80 hover:text-cream">
              Instagram {company.instagramHandle}
            </a>
          </div>
          <p className="mt-6 font-display text-lg italic text-gold">{company.tagline}</p>
          <NewsletterForm />
        </div>
        <FooterColumn title="Quick Links" links={footerExplore} />
        <FooterColumn title="VEDORA NATURALS" links={links.naturals} />
        <FooterColumn title="VEDORA NUTRITION" links={links.nutrition} />
      </div>
      <div className="border-t border-gold/30">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-5 py-6 text-sm text-cream/75 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <p>Copyright © 2026 VEDORA CRUNCHY FOOD LLP.</p>
          <div className="flex gap-6">
            <Link href="/privacy" className="hover:text-gold">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-gold">
              Terms & Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: readonly { href: string; label: string }[];
}) {
  return (
    <div>
      <h2 className="text-[0.72rem] font-medium uppercase tracking-[0.22em] text-gold">{title}</h2>
      <span className="mt-3 block h-px w-10 bg-gold/70" />
      <ul className="mt-5 space-y-3">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="text-sm text-cream/80 transition hover:text-cream">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
