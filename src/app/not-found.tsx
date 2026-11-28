import type { Metadata } from "next";
import { ButtonLink } from "@/components/ButtonLink";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <section className="px-5 pb-28 pt-40 text-center">
      <p className="text-[0.72rem] uppercase tracking-[0.28em] text-gold">404</p>
      <h1 className="mt-4 font-display text-3xl text-forest sm:text-4xl">This page could not be found.</h1>
      <p className="mx-auto mt-4 max-w-md text-ink/70">
        The link may have changed. You can return home or browse the product range.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <ButtonLink href="/">Home</ButtonLink>
        <ButtonLink href="/products" variant="secondary">
          Explore Our Products
        </ButtonLink>
      </div>
    </section>
  );
}
