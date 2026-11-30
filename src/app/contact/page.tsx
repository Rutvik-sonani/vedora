import type { Metadata } from "next";
import { ContactSection } from "@/components/ContactSection";
import { FaqList } from "@/components/FaqList";
import type { StoreProduct } from "@/lib/store-api";
import { storeGet } from "@/lib/store-server";
export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact VEDORA CRUNCHY FOOD LLP in Surat at info@vedoracrunchyfood.com, vedoracrunchyfood@gmail.com, or +91 84900 01535.",
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ intent?: string; product?: string; division?: string }>;
}) {
  const params = await searchParams;
  const known = params.product ? await storeGet<StoreProduct>(`/api/v1/products/${encodeURIComponent(params.product)}`) : null;

  return (
    <>
      <ContactSection
        asPage
        intent={params.intent}
        product={known?.name ?? params.product}
        division={known?.division?.slug ?? params.division}
      />
      <FaqList />
    </>
  );
}
