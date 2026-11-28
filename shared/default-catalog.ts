export const DEFAULT_DIVISIONS = [
  {
    slug: "naturals",
    name: "VEDORA NATURALS",
    tagline: "Dehydrated fruit and vegetables.",
    description:
      "Dehydrated fruit chips, dehydrated vegetable chips, fruit powders, and vegetable powders.",
    displayOrder: 1,
  },
  {
    slug: "nutrition",
    name: "VEDORA NUTRITION",
    tagline: "Nutrition Inspired by Nature.",
    description: "Nutritional & Superfood Powders.",
    displayOrder: 2,
  },
] as const;

export const DEFAULT_CATEGORIES = [
  {
    slug: "dehydrated-fruit-chips",
    name: "Dehydrated Fruit Chips",
    divisionSlug: "naturals",
    description: "Dehydrated fruit chips and slices.",
    displayOrder: 1,
  },
  {
    slug: "dehydrated-vegetable-chips",
    name: "Dehydrated Vegetable Chips",
    divisionSlug: "naturals",
    description: "Dehydrated vegetable chips.",
    displayOrder: 2,
  },
  {
    slug: "fruit-powders",
    name: "Fruit Powders",
    divisionSlug: "naturals",
    description: "Fruit powders for ingredient enquiries.",
    displayOrder: 3,
  },
  {
    slug: "vegetable-powders",
    name: "Vegetable Powders",
    divisionSlug: "naturals",
    description: "Vegetable powders for food applications.",
    displayOrder: 4,
  },
  {
    slug: "vitamin-b12-powder",
    name: "Vitamin B12 Powder",
    divisionSlug: "nutrition",
    description: "Vitamin B12 powder. Product details are confirmed by the company.",
    displayOrder: 1,
  },
  {
    slug: "alfalfa-powder",
    name: "Alfalfa Powder",
    divisionSlug: "nutrition",
    description: "Alfalfa powder. Product details are confirmed by the company.",
    displayOrder: 2,
  },
  {
    slug: "amla-powder",
    name: "Amla Powder",
    divisionSlug: "nutrition",
    description: "Amla powder. Product details are confirmed by the company.",
    displayOrder: 3,
  },
  {
    slug: "moringa-powder",
    name: "Moringa Powder",
    divisionSlug: "nutrition",
    description: "Moringa powder. Product details are confirmed by the company.",
    displayOrder: 4,
  },
  {
    slug: "other-nutritional-botanical-powders",
    name: "Other Nutritional & Botanical Powders",
    divisionSlug: "nutrition",
    description: "Additional nutritional and botanical powders discussed on request.",
    displayOrder: 5,
  },
] as const;
