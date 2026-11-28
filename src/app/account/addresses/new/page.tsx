import { AccountNav, AddressForm } from "@/components/AccountViews";

export default async function NewAddressPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <section className="bg-cream px-4 pb-20 pt-32 sm:px-8 sm:pt-36">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl text-forest sm:text-5xl">Add an address</h1>
        <AccountNav />
        <AddressForm returnTo={next === "/checkout" ? "/checkout" : undefined} />
      </div>
    </section>
  );
}
