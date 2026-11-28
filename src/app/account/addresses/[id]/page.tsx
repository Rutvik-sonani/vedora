import { AccountNav, AddressForm } from "@/components/AccountViews";

export default async function EditAddressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <section className="bg-cream px-4 pb-20 pt-32 sm:px-8 sm:pt-36">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl text-forest sm:text-5xl">Edit address</h1>
        <AccountNav />
        <AddressForm addressId={id} />
      </div>
    </section>
  );
}
