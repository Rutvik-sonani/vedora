import "dotenv/config";
import { products } from "../../src/data/products";
import { ROLE_PRESETS } from "../../shared/permissions";
import { DEFAULT_CATEGORIES, DEFAULT_DIVISIONS } from "../../shared/default-catalog";
import { hashPassword } from "./lib/security";
import { connectDatabase } from "./db";
import { Category, Division, Product } from "./models/catalog";
import { Offer } from "./models/engagement";
import { AdminUser, Role } from "./models/access";

/**
 * Upserts the default divisions, categories, and role presets.
 * Does not create customers, orders, reviews, or analytics.
 * Products that still have no price receive sample prices, stock, two pack sizes, and extra photos so the store can be tested locally.
 */
export async function seedCatalog() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_CATALOG_SEED !== "true") {
    throw new Error("Refusing to seed while NODE_ENV is production. Set ALLOW_CATALOG_SEED=true to override.");
  }
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required to seed the catalog.");
  }

  await connectDatabase(process.env.MONGODB_URI);

  for (const division of DEFAULT_DIVISIONS) {
    await Division.updateOne(
      { slug: division.slug },
      { $set: { ...division, active: true, origin: "default-catalog" } },
      { upsert: true },
    );
  }

  for (const category of DEFAULT_CATEGORIES) {
    const division = await Division.findOne({ slug: category.divisionSlug });
    if (!division) {
      throw new Error(`Division ${category.divisionSlug} was not created.`);
    }
    await Category.updateOne(
      { slug: category.slug },
      {
        $set: {
          name: category.name,
          description: category.description,
          displayOrder: category.displayOrder,
          division: division._id,
          active: true,
          origin: "default-catalog",
        },
      },
      { upsert: true },
    );
  }

  for (const [slug, permissions] of Object.entries(ROLE_PRESETS)) {
    await Role.updateOne(
      { slug },
      { $set: { name: slug.replaceAll("-", " "), permissions, slug } },
      { upsert: true },
    );
  }

  for (const item of products) {
    const division = await Division.findOne({ slug: item.division });
    const category = await Category.findOne({ slug: item.categorySlug });
    if (!division || !category) continue;
    await Product.updateOne(
      { slug: item.slug },
      {
        $setOnInsert: {
          sku: item.slug,
          price: null,
          stockQuantity: 0,
          reservedQuantity: 0,
          availability: "quote",
          sellMode: "both",
        },
        $set: {
          name: item.name,
          shortDescription: item.summary,
          description: item.description,
          division: division._id,
          categories: [category._id],
          applications: item.applications,
          media: [{ url: item.image, alt: item.imageAlt, kind: "image" }],
          status: "published",
        },
      },
      { upsert: true },
    );
  }

  const allowedSlugs = products.map((item) => item.slug);
  await Product.updateMany({ slug: { $nin: allowedSlugs } }, { $set: { status: "archived" } });
  await Category.updateMany(
    { slug: { $nin: DEFAULT_CATEGORIES.map((category) => category.slug) } },
    { $set: { active: false } },
  );

  await applySampleStoreData();
  await Offer.updateOne(
    { slug: "sample-welcome" },
    {
      $setOnInsert: {
        title: "Sample welcome offer",
        slug: "sample-welcome",
        description: "A local sample offer so the offer card and terms page can be reviewed.",
        terms: "This is sample text for local testing. It is not a live promotion. The offer applies only while it stays published, and it does not change a price unless a coupon code is entered at checkout.",
        offerType: "seasonal",
        status: "published",
        priority: 1,
      },
    },
    { upsert: true },
  );
  await ensureAdminFromEnv();
}

const SAMPLE_PRICES: Record<string, number> = {
  "dehydrated-fruit-chips": 180,
  "dehydrated-vegetable-chips": 170,
  "fruit-powders": 260,
  "vegetable-powders": 220,
  "vitamin-b12-powder": 349,
  "alfalfa-powder": 320,
  "amla-powder": 275,
  "moringa-powder": 299,
  "other-nutritional-botanical-powders": 249,
};

const SAMPLE_GALLERIES: Record<string, string[]> = {
  "dehydrated-fruit-chips": ["/images/banana-chips.jpg", "/images/dried-bowl.jpg", "/images/fruit-chips-top.jpg"],
  "dehydrated-vegetable-chips": ["/images/carrots.jpg", "/images/vegetables.jpg", "/images/produce-line.jpg"],
  "fruit-powders": ["/images/dried-bowl.jpg", "/images/powder-scoop.jpg", "/images/jars.jpg"],
  "vegetable-powders": ["/images/beets.jpg", "/images/white-powder.jpg", "/images/jars.jpg"],
  "vitamin-b12-powder": ["/images/white-powder.jpg", "/images/jars.jpg", "/images/matcha-bowl.jpg"],
  "alfalfa-powder": ["/images/leaves.jpg", "/images/herbs.jpg", "/images/jars.jpg"],
  "amla-powder": ["/images/herbs.jpg", "/images/spice-bowls.jpg", "/images/jars.jpg"],
  "moringa-powder": ["/images/leaves.jpg", "/images/matcha-bowl.jpg", "/images/jars.jpg"],
  "other-nutritional-botanical-powders": ["/images/spice-bowls.jpg", "/images/powder-scoop.jpg", "/images/jars.jpg"],
};

/** Fills missing prices and single-photo products with local sample data. Existing saved prices are left as they are. */
async function applySampleStoreData() {
  const rows = await Product.find({ status: "published" });
  for (const product of rows) {
    const samplePrice = SAMPLE_PRICES[product.slug];
    if (product.price == null && samplePrice != null) {
      product.price = samplePrice;
      product.stockQuantity = 48;
      product.availability = "in_stock";
      product.sellMode = "both";
    }
    const gallery = SAMPLE_GALLERIES[product.slug];
    const hasProductPhoto = (product.media ?? []).some((item: { url?: string }) => String(item.url).startsWith("/product-images/"));
    if (gallery && !hasProductPhoto && (product.media?.length ?? 0) < 2) {
      product.media = gallery.map((url) => ({ url, alt: product.name, kind: "image" as const }));
    }
    if (!product.variants?.length && product.price != null) {
      product.variants = [
        { sku: `${product.sku}-100`, label: "100 g", price: product.price, stockQuantity: 30, reservedQuantity: 0, active: true },
        { sku: `${product.sku}-250`, label: "250 g", price: Math.round(product.price * 2.2), stockQuantity: 20, reservedQuantity: 0, active: true },
      ];
    }
    await product.save();
  }
}

/** Keeps the admin sign-in matched to ADMIN_EMAIL and ADMIN_PASSWORD in .env. */
export async function ensureAdminFromEnv() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  const role = await Role.findOne({ slug: "super-admin" });
  if (!role) {
    console.warn("ADMIN_EMAIL is set, but the super-admin role is missing. Run npm run seed:catalog.");
    return;
  }
  await AdminUser.updateOne(
    { email },
    {
      $set: {
        name: "VEDORA Admin",
        email,
        passwordHash: await hashPassword(password),
        role: role._id,
        status: "active",
      },
    },
    { upsert: true },
  );
}

if (process.argv[1]?.endsWith("seed.ts")) {
  seedCatalog()
    .then(() => {
      console.log("Default divisions, categories, and roles are saved.");
      process.exit(0);
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
