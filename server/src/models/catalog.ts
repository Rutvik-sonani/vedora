import { Schema, model, models, type InferSchemaType } from "mongoose";

const divisionSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    active: { type: Boolean, default: true, index: true },
    displayOrder: { type: Number, default: 0 },
    origin: { type: String, enum: ["default-catalog", "admin"], default: "admin" },
  },
  { timestamps: true },
);

const categorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    division: { type: Schema.Types.ObjectId, ref: "Division", required: true, index: true },
    parent: { type: Schema.Types.ObjectId, ref: "Category", default: null, index: true },
    imageUrl: { type: String, default: "" },
    displayOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
    featured: { type: Boolean, default: false },
    seoTitle: { type: String, default: "" },
    seoDescription: { type: String, default: "" },
    origin: { type: String, enum: ["default-catalog", "admin"], default: "admin" },
  },
  { timestamps: true },
);

categorySchema.index({ division: 1, active: 1, displayOrder: 1 });

const variantSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    price: { type: Number, min: 0, default: null },
    salePrice: { type: Number, min: 0, default: null },
    stockQuantity: { type: Number, min: 0, default: 0 },
    reservedQuantity: { type: Number, min: 0, default: 0 },
    weightGrams: { type: Number, min: 0, default: null },
    packaging: { type: String, default: "" },
    minimumOrderQuantity: { type: Number, min: 1, default: 1 },
    active: { type: Boolean, default: true },
  },
  { _id: true },
);

const mediaSchema = new Schema(
  {
    url: { type: String, required: true },
    alt: { type: String, default: "" },
    kind: { type: String, enum: ["image", "video"], default: "image" },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sku: { type: String, required: true, unique: true, trim: true },
    division: { type: Schema.Types.ObjectId, ref: "Division", required: true, index: true },
    categories: [{ type: Schema.Types.ObjectId, ref: "Category", index: true }],
    shortDescription: { type: String, default: "" },
    description: { type: String, default: "" },
    ingredients: { type: String, default: "" },
    storageInstructions: { type: String, default: "" },
    applications: [{ type: String }],
    specifications: [{ label: { type: String }, value: { type: String } }],
    media: [mediaSchema],
    variants: [variantSchema],
    price: { type: Number, min: 0, default: null },
    salePrice: { type: Number, min: 0, default: null },
    taxRate: { type: Number, min: 0, default: null },
    stockQuantity: { type: Number, min: 0, default: 0 },
    reservedQuantity: { type: Number, min: 0, default: 0 },
    lowStockThreshold: { type: Number, min: 0, default: 0 },
    minimumOrderQuantity: { type: Number, min: 1, default: 1 },
    maximumOrderQuantity: { type: Number, min: 1, default: null },
    unit: { type: String, default: "" },
    weight: { type: Number, min: 0, default: null },
    weightUnit: { type: String, enum: ["g", "kg"], default: "g" },
    packagingSize: { type: String, default: "" },
    sellMode: { type: String, enum: ["retail", "bulk", "both"], default: "both" },
    availability: {
      type: String,
      enum: ["in_stock", "low_stock", "out_of_stock", "made_to_order", "quote"],
      default: "quote",
    },
    codEligible: { type: Boolean, default: true },
    featured: { type: Boolean, default: false, index: true },
    newArrival: { type: Boolean, default: false },
    bestseller: { type: Boolean, default: false },
    status: { type: String, enum: ["draft", "published", "archived"], default: "draft", index: true },
    seoTitle: { type: String, default: "" },
    seoDescription: { type: String, default: "" },
    keywords: [{ type: String }],
  },
  { timestamps: true },
);

productSchema.index({ name: "text", shortDescription: "text", keywords: "text", sku: "text" });
productSchema.index({ status: 1, division: 1, featured: 1 });

export type DivisionDocument = InferSchemaType<typeof divisionSchema>;
export type CategoryDocument = InferSchemaType<typeof categorySchema>;
export type ProductDocument = InferSchemaType<typeof productSchema>;

export const Division = models.Division || model("Division", divisionSchema);
export const Category = models.Category || model("Category", categorySchema);
export const Product = models.Product || model("Product", productSchema);
