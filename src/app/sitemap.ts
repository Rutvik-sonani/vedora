import type { MetadataRoute } from "next";
import { products } from "@/data/products";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const routes = ["/", "/about", "/products", "/naturals", "/nutrition", "/contact", "/privacy", "/terms"];
  const lastModified = new Date("2026-11-17");

  return [
    ...routes.map((route) => ({
      url: new URL(route, base).toString(),
      lastModified,
    })),
    ...products.map((product) => ({
      url: new URL(`/products/${product.slug}`, base).toString(),
      lastModified,
    })),
  ];
}
