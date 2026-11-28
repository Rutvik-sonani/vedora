import type { Metadata } from "next";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export const metadata: Metadata = {
  title: "Products",
  description:
    "Browse dehydrated fruit and vegetable products from VEDORA NATURALS and nutritional powders from VEDORA NUTRITION.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ division?: string; q?: string }>;
}) {
  const { division, q } = await searchParams;
  const selected = division && /^[a-z0-9-]+$/.test(division) ? division : "";
  return <CatalogBrowser initialQuery={q} initialDivision={selected} />;
}
