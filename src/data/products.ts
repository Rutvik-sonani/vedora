export type DivisionId = "naturals" | "nutrition";

export type DetailRow = { label: string; value: string };

export type Product = {
  slug: string;
  name: string;
  division: DivisionId;
  category: string;
  categorySlug: string;
  summary: string;
  description: string;
  image: string;
  imageAlt: string;
  imageNote?: string;
  applications: string[];
  specifications: DetailRow[];
  packaging: DetailRow[];
  available: number;
};

export type Category = {
  slug: string;
  name: string;
  division: DivisionId;
  description: string;
  image: string;
  imageAlt: string;
  href: string;
};

const specifications = (): DetailRow[] => [
  { label: "Physical form", value: "To be confirmed" },
  { label: "Ingredient details", value: "To be confirmed" },
  { label: "Shelf life", value: "To be confirmed" },
  { label: "Storage", value: "To be confirmed" },
];

const packaging = (): DetailRow[] => [
  { label: "Retail pack", value: "To be confirmed" },
  { label: "Bulk pack", value: "To be confirmed" },
];

function product(
  entry: Omit<Product, "specifications" | "packaging" | "available">,
): Product {
  return { ...entry, specifications: specifications(), packaging: packaging(), available: 0 };
}

const catalog: { file: string; name: string; division: DivisionId }[] = [
  { file: "Beetroot-powder.jpeg", name: "Beetroot Powder", division: "naturals" },
  { file: "Carrot-powder.jpeg", name: "Carrot Powder", division: "naturals" },
  { file: "Garlic-powder.jpeg", name: "Garlic Powder", division: "naturals" },
  { file: "Green-chilli-powder.jpeg", name: "Green Chilli Powder", division: "naturals" },
  { file: "Onion-powder.jpeg", name: "Onion Powder", division: "naturals" },
  { file: "Spinach-powder.jpeg", name: "Spinach Powder", division: "naturals" },
  { file: "Tomato-powder.jpeg", name: "Tomato Powder", division: "naturals" },
  { file: "Alfalfa-powder.jpeg", name: "Alfalfa Powder", division: "nutrition" },
  { file: "Amla-powder.jpeg", name: "Amla Powder", division: "nutrition" },
  { file: "B12-powder.jpeg", name: "Vitamin B12 Powder", division: "nutrition" },
  { file: "Harde-powder.jpeg", name: "Harde Powder", division: "nutrition" },
  { file: "Moringa-powder.jpeg", name: "Moringa Powder", division: "nutrition" },
  { file: "Trifala-powder.jpeg", name: "Trifala Powder", division: "nutrition" },
];

export const products: Product[] = catalog.map((item) => {
  const slug = item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const divisionName = item.division === "naturals" ? "VEDORA NATURALS" : "VEDORA NUTRITION";
  return product({
    slug,
    name: item.name,
    division: item.division,
    category: item.name,
    categorySlug: slug,
    summary: `${item.name} from ${divisionName}.`,
    description: `${item.name} is supplied by ${divisionName}. Pack size and specification are shared on request.`,
    image: `/product-images/${item.file}`,
    imageAlt: item.name,
    applications: [],
  });
});

export const categories: Category[] = products.map((item) => ({
  slug: item.slug,
  name: item.name,
  division: item.division,
  description: item.summary,
  image: item.image,
  imageAlt: item.imageAlt,
  href: `/products/${item.slug}`,
}));

export const galleries = {
  naturals: [
    { src: "/images/dried-bowl.jpg", alt: "Dehydrated fruit slices in a white bowl" },
    { src: "/images/banana-chips.jpg", alt: "Golden banana chips in a bowl" },
    { src: "/images/fruit-chips-top.jpg", alt: "Colourful dehydrated chips in a dark bowl" },
    { src: "/images/apples.jpg", alt: "Fresh red apples" },
    { src: "/images/pineapple.jpg", alt: "A whole pineapple" },
    { src: "/images/oranges.jpg", alt: "Fresh oranges with leaves" },
    { src: "/images/beets.jpg", alt: "Fresh beetroots with stems and leaves" },
    { src: "/images/carrots.jpg", alt: "Fresh carrots with leafy tops" },
  ],
  nutrition: [
    { src: "/images/matcha-bowl.jpg", alt: "Green botanical powder in a ceramic bowl" },
    { src: "/images/white-powder.jpg", alt: "Pale fine powder in ceramic bowls" },
    { src: "/images/spice-bowls.jpg", alt: "Botanical spices and powders arranged on wood" },
    { src: "/images/matcha-table.jpg", alt: "Green botanical powder with a bamboo whisk" },
    { src: "/images/herbs.jpg", alt: "Leafy greens and fresh vegetables on a board" },
    { src: "/images/leaves.jpg", alt: "A green leafy stem against a light background" },
    { src: "/images/powder-scoop.jpg", alt: "A scatter of dried botanical seeds and herbs" },
    { src: "/images/market.jpg", alt: "A market stall of fresh produce" },
  ],
};

export function getProduct(slug: string) {
  return products.find((item) => item.slug === slug);
}

export function getProductsByDivision(division: DivisionId) {
  return products.filter((item) => item.division === division);
}

export function getProductsByCategory(categorySlug: string) {
  return products.filter((item) => item.categorySlug === categorySlug);
}

export function getRelated(slug: string, limit = 3) {
  const current = getProduct(slug);
  if (!current) return [];
  const sameCategory = products.filter(
    (item) => item.slug !== slug && item.categorySlug === current.categorySlug,
  );
  const sameDivision = products.filter(
    (item) =>
      item.slug !== slug &&
      item.division === current.division &&
      item.categorySlug !== current.categorySlug,
  );
  return [...sameCategory, ...sameDivision].slice(0, limit);
}

export function divisionLabel(division: DivisionId) {
  return division === "naturals" ? "VEDORA NATURALS" : "VEDORA NUTRITION";
}
