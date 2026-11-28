import { Schema, model, models } from "mongoose";

const couponSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, default: "" },
    discountType: { type: String, enum: ["percentage", "fixed", "free_shipping"], required: true },
    discountValue: { type: Number, min: 0, default: 0 },
    maximumDiscount: { type: Number, min: 0, default: null },
    minimumCartValue: { type: Number, min: 0, default: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    usageLimit: { type: Number, min: 0, default: null },
    perCustomerLimit: { type: Number, min: 0, default: 1 },
    usedCount: { type: Number, min: 0, default: 0 },
    divisions: [{ type: Schema.Types.ObjectId, ref: "Division" }],
    categories: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    products: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    excludedProducts: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    minimumQuantity: { type: Number, min: 0, default: 0 },
    paymentMethods: [{ type: String, enum: ["cod", "online"] }],
    postalCodes: [{ type: String, trim: true }],
    firstOrderOnly: { type: Boolean, default: false },
    active: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

const couponUsageSchema = new Schema(
  {
    coupon: { type: Schema.Types.ObjectId, ref: "Coupon", required: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
  },
  { timestamps: true },
);

couponUsageSchema.index({ coupon: 1, customer: 1 });

const offerSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: "" },
    terms: { type: String, default: "" },
    offerType: {
      type: String,
      enum: [
        "percentage",
        "flat",
        "buy_more_save_more",
        "bundle",
        "division",
        "free_shipping",
        "first_purchase",
        "seasonal",
        "limited_time",
      ],
      required: true,
    },
    bannerUrl: { type: String, default: "" },
    coupon: { type: Schema.Types.ObjectId, ref: "Coupon", default: null },
    divisions: [{ type: Schema.Types.ObjectId, ref: "Division" }],
    categories: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    products: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    minimumCartValue: { type: Number, min: 0, default: 0 },
    minimumQuantity: { type: Number, min: 0, default: 0 },
    paymentMethods: [{ type: String, enum: ["cod", "online"] }],
    postalCodes: [{ type: String, trim: true }],
    firstOrderOnly: { type: Boolean, default: false },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    priority: { type: Number, default: 0 },
    status: { type: String, enum: ["draft", "scheduled", "published", "archived"], default: "draft", index: true },
  },
  { timestamps: true },
);

const announcementSchema = new Schema(
  {
    message: { type: String, required: true, trim: true },
    ctaLabel: { type: String, default: "" },
    ctaHref: { type: String, default: "" },
    backgroundColor: { type: String, default: "#123B20" },
    textColor: { type: String, default: "#F8F4E9" },
    display: { type: String, enum: ["static", "scroll"], default: "static" },
    displayOrder: { type: Number, default: 0 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    active: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

const reviewSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", default: null, index: true },
    order: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    authorName: { type: String, default: "", trim: true },
    format: { type: String, enum: ["text", "image", "video"], default: "text" },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: "", trim: true },
    body: { type: String, default: "", trim: true },
    media: [
      {
        url: { type: String, required: true },
        kind: { type: String, enum: ["image", "video"], required: true },
      },
    ],
    status: { type: String, enum: ["pending", "approved", "rejected", "hidden"], default: "pending", index: true },
    featured: { type: Boolean, default: false },
    verifiedPurchase: { type: Boolean, default: false },
    showName: { type: Boolean, default: false },
    showCity: { type: Boolean, default: false },
    city: { type: String, default: "" },
    response: { type: String, default: "" },
  },
  { timestamps: true },
);

reviewSchema.index({ product: 1, customer: 1, order: 1 });

const inquirySchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    company: { type: String, default: "", trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    division: { type: String, enum: ["naturals", "nutrition", "both", ""], default: "" },
    productOfInterest: { type: String, default: "" },
    estimatedQuantity: { type: String, default: "" },
    inquiryType: {
      type: String,
      enum: ["product", "bulk", "distributor", "partnership", "general", "feedback"],
      default: "general",
      index: true,
    },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ["new", "contacted", "in_discussion", "quotation_sent", "converted", "closed", "not_interested"],
      default: "new",
      index: true,
    },
    assignee: { type: Schema.Types.ObjectId, ref: "AdminUser", default: null },
    followUpOn: { type: Date, default: null },
    internalNotes: { type: String, default: "" },
  },
  { timestamps: true },
);

inquirySchema.index({ createdAt: -1 });

export const Coupon = models.Coupon || model("Coupon", couponSchema);
export const CouponUsage = models.CouponUsage || model("CouponUsage", couponUsageSchema);
export const Offer = models.Offer || model("Offer", offerSchema);
export const Announcement = models.Announcement || model("Announcement", announcementSchema);
export const Review = models.Review || model("Review", reviewSchema);
export const Inquiry = models.Inquiry || model("Inquiry", inquirySchema);
