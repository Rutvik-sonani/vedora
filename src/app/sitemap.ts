import type { MetadataRoute } from "next";
import type { StoreList } from "@/lib/store-api";
import { storeGet } from "@/lib/store-server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const routes = ["/", "/about", "/products", "/naturals", "/nutrition", "/contact", "/privacy", "/terms"];
  const lastModified = new Date();
  const products = await storeGet<StoreList>("/api/v1/products?limit=100&sort=name");

  return [
    ...routes.map((route) => ({
      url: new URL(route, base).toString(),
      lastModified,
    })),
    ...(products?.items ?? []).map((product) => ({
      url: new URL(`/products/${product.slug}`, base).toString(),
      lastModified,
    })),
  ];
}
