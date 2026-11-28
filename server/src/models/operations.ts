import { Schema, model, models } from "mongoose";

const movementSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    variantId: { type: Schema.Types.ObjectId, default: null },
    type: {
      type: String,
      enum: ["opening", "added", "reserved", "released", "sold", "adjustment"],
      required: true,
    },
    quantity: { type: Number, required: true },
    reason: { type: String, default: "" },
    actorId: { type: Schema.Types.ObjectId, default: null },
    order: { type: Schema.Types.ObjectId, ref: "Order", default: null },
  },
  { timestamps: true },
);

const shipmentSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    courierName: { type: String, required: true, trim: true },
    courierWebsite: { type: String, default: "" },
    trackingNumber: { type: String, default: "" },
    trackingUrl: { type: String, default: "" },
    dispatchedAt: { type: Date, default: null },
    estimatedDeliveryAt: { type: Date, default: null },
    history: [
      {
        trackingNumber: { type: String, default: "" },
        trackingUrl: { type: String, default: "" },
        at: { type: Date, default: Date.now },
        by: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true },
);

const paymentSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    provider: { type: String, default: "" },
    providerOrderId: { type: String, default: "" },
    providerPaymentId: { type: String, default: "" },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, required: true },
    rawEventId: { type: String, default: "" },
  },
  { timestamps: true },
);

paymentSchema.index({ provider: 1, rawEventId: 1 }, { unique: true, partialFilterExpression: { rawEventId: { $gt: "" } } });

const notificationSchema = new Schema(
  {
    audience: { type: String, enum: ["customer", "admin"], required: true },
    recipientId: { type: Schema.Types.ObjectId, default: null, index: true },
    channel: { type: String, enum: ["in_app", "email", "sms"], required: true },
    template: { type: String, required: true },
    title: { type: String, default: "" },
    body: { type: String, default: "" },
    status: { type: String, enum: ["queued", "sent", "failed", "read"], default: "queued", index: true },
    error: { type: String, default: "" },
  },
  { timestamps: true },
);

const bannerSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    imageUrl: { type: String, default: "" },
    href: { type: String, default: "" },
    placement: { type: String, default: "homepage" },
    displayOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: false },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const websiteContentSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    title: { type: String, default: "" },
    body: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ["draft", "published"], default: "draft" },
    publishAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const faqSchema = new Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true },
    scope: { type: String, enum: ["site", "product"], default: "site" },
    product: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    displayOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const newsletterSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    consentAt: { type: Date, required: true },
    unsubscribedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const InventoryMovement = models.InventoryMovement || model("InventoryMovement", movementSchema);
export const Shipment = models.Shipment || model("Shipment", shipmentSchema);
export const Payment = models.Payment || model("Payment", paymentSchema);
export const Notification = models.Notification || model("Notification", notificationSchema);
export const Banner = models.Banner || model("Banner", bannerSchema);
export const WebsiteContent = models.WebsiteContent || model("WebsiteContent", websiteContentSchema);
export const Faq = models.Faq || model("Faq", faqSchema);
export const NewsletterSubscriber = models.NewsletterSubscriber || model("NewsletterSubscriber", newsletterSchema);
