import type { Metadata } from "next";
import { ContactSection } from "@/components/ContactSection";
import { FaqList } from "@/components/FaqList";
import { getProduct } from "@/data/products";
export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact VEDORA CRUNCHY FOOD LLP in Surat at vedoracrunchyfood@gmail.com or +91 84900 01535.",
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ intent?: string; product?: string; division?: string }>;
}) {
  const params = await searchParams;
  const known = params.product ? getProduct(params.product) : undefined;

  return (
    <>
      <ContactSection
        asPage
        intent={params.intent}
        product={known?.name ?? params.product}
        division={known?.division ?? params.division}
      />
      <FaqList />
    </>
  );
}
