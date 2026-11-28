import "dotenv/config";
import { products } from "../../src/data/products";
import { connectDatabase, databaseStatus } from "./db";
import { Division, Product } from "./models/catalog";
import { Cart, Wishlist } from "./models/commerce";
import { Offer, Review } from "./models/engagement";

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  await connectDatabase(process.env.MONGODB_URI);
  if (databaseStatus() !== "connected") throw new Error("Could not connect to the database.");
  const removed = await Product.deleteMany({});
  await Cart.updateMany({}, { $set: { items: [] } });
  await Wishlist.updateMany({}, { $set: { items: [] } });
  await Review.deleteMany({});
  await Offer.updateMany({}, { $set: { products: [] } });

  const created = [];
  for (const item of products) {
    const division = await Division.findOne({ slug: item.division });
    if (!division) throw new Error(`Missing division ${item.division}`);
    const product = await Product.create({
      name: item.name,
      slug: item.slug,
      sku: `VED-${item.slug.toUpperCase().replace(/-/g, "")}`,
      division: division._id,
      categories: [],
      shortDescription: item.summary,
      description: item.description,
      applications: [],
      specifications: [],
      media: [{ url: item.image, alt: item.imageAlt, kind: "image" }],
      price: null,
      salePrice: null,
      stockQuantity: 0,
      reservedQuantity: 0,
      availability: "out_of_stock",
      sellMode: "both",
      status: "published",
    });
    created.push(product.name);
  }
  console.log(JSON.stringify({ removed: removed.deletedCount, created }));
  process.exit(0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
