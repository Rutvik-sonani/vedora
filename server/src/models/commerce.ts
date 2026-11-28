import { Schema, model, models } from "mongoose";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "../../../shared/order-lifecycle";

const addressSnapshot = {
  fullName: { type: String, default: "" },
  phone: { type: String, default: "" },
  line1: { type: String, default: "" },
  line2: { type: String, default: "" },
  area: { type: String, default: "" },
  landmark: { type: String, default: "" },
  city: { type: String, default: "" },
  state: { type: String, default: "" },
  postalCode: { type: String, default: "" },
  country: { type: String, default: "" },
  addressType: { type: String, enum: ["home", "office", "other"], default: "home" },
};

const customerSchema = new Schema(
  {
    fullName: { type: String, default: "", trim: true },
    email: { type: String, lowercase: true, trim: true, default: "" },
    phone: { type: String, required: true, unique: true, trim: true },
    phoneVerifiedAt: { type: Date, default: null },
    emailVerifiedAt: { type: Date, default: null },
    emailCodeHash: { type: String, default: "" },
    emailCodeExpiresAt: { type: Date, default: null },
    status: { type: String, enum: ["active", "inactive"], default: "active", index: true },
    lastLoginAt: { type: Date, default: null },
    notes: { type: String, default: "" },
  },
  { timestamps: true },
);

customerSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string", $gt: "" } } });

const addressSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    ...addressSnapshot,
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const wishlistSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, unique: true },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        addedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

const cartItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, default: null },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: true },
);

const cartSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, unique: true },
    items: [cartItemSchema],
    couponCode: { type: String, default: "" },
  },
  { timestamps: true },
);

const orderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    variantId: { type: Schema.Types.ObjectId, default: null },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    variantLabel: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    items: { type: [orderItemSchema], required: true },
    shippingAddress: addressSnapshot,
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    shipping: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    couponCode: { type: String, default: "" },
    paymentMethod: { type: String, enum: ["cod", "online"], required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "pending", index: true },
    fulfillmentStatus: { type: String, enum: ORDER_STATUSES, default: "pending", index: true },
    customerNote: { type: String, default: "" },
    internalNote: { type: String, default: "" },
    inventoryState: { type: String, enum: ["reserved", "sold", "released"], default: "reserved" },
    paymentExpiresAt: { type: Date, default: null },
    history: [
      {
        from: { type: String, default: "" },
        to: { type: String, required: true },
        at: { type: Date, default: Date.now },
        by: { type: String, default: "" },
        remarks: { type: String, default: "" },
      },
    ],
  },
  { timestamps: true },
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ customer: 1, createdAt: -1 });

const orderCounterSchema = new Schema({
  year: { type: Number, required: true, unique: true },
  sequence: { type: Number, required: true, default: 0 },
});

export const Customer = models.Customer || model("Customer", customerSchema);
export const Address = models.Address || model("Address", addressSchema);
export const Wishlist = models.Wishlist || model("Wishlist", wishlistSchema);
export const Cart = models.Cart || model("Cart", cartSchema);
export const Order = models.Order || model("Order", orderSchema);
export const OrderCounter = models.OrderCounter || model("OrderCounter", orderCounterSchema);
