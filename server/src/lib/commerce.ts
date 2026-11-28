import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Types } from "mongoose";
import { canTransitionOrder, type OrderStatus } from "../../../shared/order-lifecycle";
import { AuditLog, OtpDispatch, OtpVerification, Setting } from "../models/access";
import { Category, Division, Product } from "../models/catalog";
import { Address, Cart, Customer, Order, Wishlist } from "../models/commerce";
import { Announcement, Coupon, CouponUsage, Inquiry, Offer, Review } from "../models/engagement";
import { InventoryMovement, Notification, Payment, Shipment } from "../models/operations";
import { sendFast2SmsOtp } from "./fast2sms";
import { notifyCustomer, sendPlainEmail } from "./notify";
import { HttpError, debugOtpAllowed, hashOtp, newOtpCode, normalizePhone, otpHashesMatch } from "./security";

type Id = Types.ObjectId | string;

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function money(value: number) {
  return Math.round(value * 100) / 100;
}

export function unitPrice(product: { price?: number | null; salePrice?: number | null }, variant?: { price?: number | null; salePrice?: number | null } | null) {
  const regular = variant?.price ?? product.price;
  const sale = variant?.salePrice ?? product.salePrice;
  if (regular == null && sale == null) return null;
  if (sale != null && sale >= 0 && (regular == null || sale <= regular)) return sale;
  return regular ?? null;
}

export function availableQuantity(product: { stockQuantity: number; reservedQuantity: number }, variant?: { stockQuantity: number; reservedQuantity: number } | null) {
  const stock = variant ? variant.stockQuantity : product.stockQuantity;
  const reserved = variant ? variant.reservedQuantity : product.reservedQuantity;
  return Math.max(0, stock - reserved);
}

function boundedLimit(name: string, fallback: number, min: number, max: number) {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) return fallback;
  return value;
}

export function otpSendLimits() {
  return {
    resendSeconds: boundedLimit("OTP_RESEND_SECONDS", 60, 30, 300),
    hourly: boundedLimit("OTP_HOURLY_LIMIT", 3, 1, 10),
    daily: boundedLimit("OTP_DAILY_LIMIT", 5, 1, 20),
    ipHourly: boundedLimit("OTP_IP_HOURLY_LIMIT", 10, 1, 50),
    ipDaily: boundedLimit("OTP_IP_DAILY_LIMIT", 20, 1, 100),
  };
}

async function assertOtpSendAllowed(phone: string, ip: string) {
  const limits = otpSendLimits();
  const now = Date.now();
  const latest = await OtpDispatch.findOne({ phone }).sort({ createdAt: -1 });
  if (latest) {
    const elapsed = now - latest.createdAt.getTime();
    const wait = limits.resendSeconds * 1000 - elapsed;
    if (wait > 0) {
      throw new HttpError(429, `Please wait ${Math.ceil(wait / 1000)} seconds before requesting another code.`);
    }
  }
  const hourAgo = new Date(now - 60 * 60 * 1000);
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const [hourCount, dayCount, ipHourCount, ipDayCount] = await Promise.all([
    OtpDispatch.countDocuments({ phone, createdAt: { $gte: hourAgo } }),
    OtpDispatch.countDocuments({ phone, createdAt: { $gte: dayAgo } }),
    ip ? OtpDispatch.countDocuments({ ip, createdAt: { $gte: hourAgo } }) : 0,
    ip ? OtpDispatch.countDocuments({ ip, createdAt: { $gte: dayAgo } }) : 0,
  ]);
  if (hourCount >= limits.hourly) throw new HttpError(429, `This number can receive ${limits.hourly} codes each hour. Please try again later.`);
  if (dayCount >= limits.daily) throw new HttpError(429, `This number can receive ${limits.daily} codes each day. Please try again tomorrow.`);
  if (ipHourCount >= limits.ipHourly || ipDayCount >= limits.ipDaily) {
    throw new HttpError(429, "Too many code requests from this connection. Please try again later.");
  }
  return limits.resendSeconds;
}

export async function sendLoginOtp(phoneInput: string, countryCode?: string, ip = "") {
  const phone = normalizePhone(phoneInput, countryCode);
  const retryAfterSeconds = await assertOtpSendAllowed(phone, ip);
  const code = newOtpCode();
  const record = await OtpVerification.create({
    phone,
    codeHash: hashOtp(code),
    purpose: "login",
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });
  await OtpDispatch.create({ phone, ip, createdAt: new Date() });
  let delivered = false;
  try {
    delivered = await sendFast2SmsOtp(code, phone);
    if (!delivered) {
      const webhook = process.env.SMS_WEBHOOK_URL?.trim();
      if (webhook) {
        const response = await fetch(webhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ to: phone, message: `Your VEDORA verification code is ${code}. It expires in 5 minutes.` }),
        });
        if (!response.ok) throw new HttpError(502, "The verification code could not be sent.");
        delivered = true;
      }
    }
  } catch (error) {
    await OtpVerification.deleteOne({ _id: record._id });
    throw error;
  }
  const data: { phone: string; retryAfterSeconds: number; debugCode?: string } = { phone, retryAfterSeconds };
  if (!delivered && debugOtpAllowed()) data.debugCode = code;
  return data;
}

export async function verifyLoginOtp(phoneInput: string, code: string, countryCode?: string, profile?: { fullName?: string; email?: string }) {
  const phone = normalizePhone(phoneInput, countryCode);
  const record = await OtpVerification.findOne({ phone, purpose: "login", consumedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  if (!record || record.attempts >= 5) throw new HttpError(400, "That code is invalid or has expired.");
  if (!otpHashesMatch(record.codeHash, hashOtp(code.trim()))) {
    record.attempts += 1;
    await record.save();
    throw new HttpError(400, "That code is invalid or has expired.");
  }
  record.consumedAt = new Date();
  await record.save();

  let customer = await Customer.findOne({ phone });
  const created = !customer;
  if (!customer) {
    customer = await Customer.create({
      phone,
      fullName: profile?.fullName?.trim() ?? "",
      email: profile?.email?.trim().toLowerCase() ?? "",
      phoneVerifiedAt: new Date(),
      status: "active",
      lastLoginAt: new Date(),
    });
  } else {
    if (customer.status !== "active") throw new HttpError(403, "This account is not active.");
    customer.phoneVerifiedAt = customer.phoneVerifiedAt ?? new Date();
    customer.lastLoginAt = new Date();
    if (!customer.fullName && profile?.fullName) customer.fullName = profile.fullName.trim();
    if (!customer.email && profile?.email) customer.email = profile.email.trim().toLowerCase();
    await customer.save();
  }
  if (created) {
    await Notification.create({ audience: "admin", channel: "in_app", template: "new-customer", title: "New customer", body: phone, status: "sent" });
  }
  return customer;
}

export function presentCustomer(customer: { _id: Id; fullName: string; email: string; phone: string; phoneVerifiedAt?: Date | null; emailVerifiedAt?: Date | null; status: string; createdAt?: Date; lastLoginAt?: Date | null }) {
  return {
    id: customer._id,
    fullName: customer.fullName,
    email: customer.email,
    phone: customer.phone,
    phoneVerified: Boolean(customer.phoneVerifiedAt),
    emailVerified: Boolean(customer.emailVerifiedAt),
    profileComplete: Boolean(customer.fullName && customer.email),
    status: customer.status,
    createdAt: customer.createdAt,
    lastLoginAt: customer.lastLoginAt,
  };
}

export async function requestEmailVerification(customerId: string) {
  const customer = await Customer.findById(customerId);
  if (!customer) throw new HttpError(401, "Authentication is required.");
  if (!customer.email) throw new HttpError(400, "Save an email address first.");
  const code = newOtpCode();
  customer.emailCodeHash = hashOtp(code);
  customer.emailCodeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await customer.save();
  let sent = false;
  try {
    sent = await sendPlainEmail(customer.email, "Verify your VEDORA email", `Your VEDORA verification code is ${code}. It expires in 15 minutes.`);
  } catch {
    sent = false;
  }
  return { sent, ...(sent || !debugOtpAllowed() ? {} : { debugCode: code }) };
}

export async function confirmEmailVerification(customerId: string, code: string) {
  const customer = await Customer.findById(customerId);
  if (!customer?.emailCodeHash || !customer.emailCodeExpiresAt || customer.emailCodeExpiresAt.getTime() < Date.now()) {
    throw new HttpError(400, "Request a new verification code.");
  }
  if (!otpHashesMatch(customer.emailCodeHash, hashOtp(code.trim()))) throw new HttpError(400, "That code is not correct.");
  customer.emailVerifiedAt = new Date();
  customer.emailCodeHash = "";
  customer.emailCodeExpiresAt = null;
  await customer.save();
  return presentCustomer(customer);
}

export async function listPublicProducts(query: Record<string, string | undefined>) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
  const filter: Record<string, unknown> = { status: "published" };
  if (query.division) {
    const division = await Division.findOne({ slug: query.division, active: true });
    if (!division) return { items: [], page, pages: 0, total: 0 };
    filter.division = division._id;
  }
  if (query.category) {
    const category = await Category.findOne({ slug: query.category, active: true });
    if (!category) return { items: [], page, pages: 0, total: 0 };
    filter.categories = category._id;
  }
  if (query.availability) filter.availability = query.availability;
  if (query.sellMode) filter.sellMode = query.sellMode;
  if (query.q) filter.name = new RegExp(escapeRegex(query.q), "i");
  const min = query.minPrice ? Number(query.minPrice) : null;
  const max = query.maxPrice ? Number(query.maxPrice) : null;
  if (min != null || max != null) {
    filter.price = {};
    if (min != null) (filter.price as { $gte?: number }).$gte = min;
    if (max != null) (filter.price as { $lte?: number }).$lte = max;
  }
  const sort: Record<string, 1 | -1> =
    query.sort === "price_asc" ? { price: 1 } :
    query.sort === "price_desc" ? { price: -1 } :
    query.sort === "name" ? { name: 1 } :
    query.sort === "featured" ? { featured: -1, createdAt: -1 } :
    { createdAt: -1 };
  const total = await Product.countDocuments(filter);
  const products = await Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate("division").populate("categories");
  return { items: products.map((item) => presentProduct(item)), page, pages: Math.ceil(total / limit), total };
}

export function presentProduct(product: {
  _id: Id;
  name: string;
  slug: string;
  sku: string;
  shortDescription?: string;
  description?: string;
  price?: number | null;
  salePrice?: number | null;
  stockQuantity: number;
  reservedQuantity: number;
  availability: string;
  sellMode: string;
  featured?: boolean;
  newArrival?: boolean;
  bestseller?: boolean;
  minimumOrderQuantity?: number;
  unit?: string;
  weight?: number | null;
  weightUnit?: string;
  media?: { url: string; alt?: string; kind?: string }[];
  variants?: { _id: Id; sku: string; label: string; price?: number | null; salePrice?: number | null; stockQuantity: number; reservedQuantity: number; minimumOrderQuantity?: number; active?: boolean; packaging?: string }[];
  division?: { slug?: string; name?: string } | null;
  categories?: { _id?: Id; slug?: string; name?: string }[];
  codEligible?: boolean;
  specifications?: { label: string; value: string }[];
  applications?: string[];
  ingredients?: string;
  storageInstructions?: string;
  seoTitle?: string;
  seoDescription?: string;
  status?: string;
}, admin = false) {
  const price = unitPrice(product);
  return {
    id: product._id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    shortDescription: product.shortDescription ?? "",
    description: product.description ?? "",
    price: product.price ?? null,
    salePrice: product.salePrice ?? null,
    currentPrice: price,
    purchasable: price != null && product.sellMode !== "bulk",
    available: availableQuantity(product),
    availability: product.availability,
    sellMode: product.sellMode,
    featured: Boolean(product.featured),
    newArrival: Boolean(product.newArrival),
    bestseller: Boolean(product.bestseller),
    minimumOrderQuantity: product.minimumOrderQuantity ?? 1,
    unit: product.unit ?? "",
    weight: product.weight ?? null,
    weightUnit: product.weightUnit === "kg" ? "kg" : "g",
    media: product.media ?? [],
    division: product.division && "slug" in product.division ? { slug: product.division.slug, name: product.division.name } : null,
    categories: (product.categories ?? []).map((category) => ({
      slug: category.slug,
      name: category.name,
      ...(admin && category._id ? { id: String(category._id) } : {}),
    })),
    variants: (product.variants ?? []).filter((variant) => variant.active !== false).map((variant) => ({
      id: variant._id,
      sku: variant.sku,
      label: variant.label,
      price: variant.price ?? null,
      salePrice: variant.salePrice ?? null,
      currentPrice: unitPrice(product, variant),
      available: availableQuantity(product, variant),
      minimumOrderQuantity: variant.minimumOrderQuantity ?? 1,
      packaging: variant.packaging ?? "",
      ...(admin ? { stockQuantity: variant.stockQuantity, reservedQuantity: variant.reservedQuantity } : {}),
    })),
    codEligible: product.codEligible !== false,
    specifications: product.specifications ?? [],
    applications: product.applications ?? [],
    ingredients: product.ingredients ?? "",
    storageInstructions: product.storageInstructions ?? "",
    seoTitle: product.seoTitle ?? "",
    seoDescription: product.seoDescription ?? "",
    ...(admin ? { stockQuantity: product.stockQuantity, reservedQuantity: product.reservedQuantity, status: product.status ?? "draft" } : {}),
  };
}

export async function getPublicProduct(slug: string) {
  const product = await Product.findOne({ slug, status: "published" }).populate("division").populate("categories");
  if (!product) throw new HttpError(404, "Not found.");
  const reviews = await Review.find({ product: product._id, status: "approved" }).sort({ createdAt: -1 }).limit(12).populate("customer", "fullName");
  const divisionId = product.division && typeof product.division === "object" && "_id" in product.division ? String(product.division._id) : String(product.division ?? "");
  return {
    ...presentProduct(product),
    offers: (await publishedOffers()).filter((offer) => {
      const productIds = offer.products.map((item) => item.id);
      const divisionIds = offer.divisions.map((item) => item.id);
      if (!productIds.length && !divisionIds.length) return true;
      if (productIds.includes(String(product._id))) return true;
      return Boolean(divisionId) && divisionIds.includes(divisionId);
    }).map((offer) => ({ title: offer.title, slug: offer.slug, couponCode: offer.couponCode })),
    reviews: reviews.map((review) => ({
      id: review._id,
      rating: review.rating,
      title: review.title,
      body: review.body,
      media: review.media,
      verifiedPurchase: review.verifiedPurchase,
      name: review.showName ? (review.customer as { fullName?: string } | null)?.fullName ?? "" : "",
      city: review.showCity ? review.city : "",
      createdAt: review.createdAt,
    })),
  };
}

async function loadCartProduct(productId: string, variantId?: string | null) {
  const product = await Product.findById(productId);
  if (!product || product.status !== "published") throw new HttpError(400, "This product is not available.");
  const variant = variantId ? product.variants.id(variantId) : null;
  if (variantId && !variant) throw new HttpError(400, "That pack size is not available.");
  if (product.sellMode === "bulk") throw new HttpError(400, "This product is available through a quote request.");
  const price = unitPrice(product, variant);
  if (price == null) throw new HttpError(400, "This product is available on request until a price is confirmed.");
  return { product, variant, price };
}

export async function getOrCreateCart(customerId: string) {
  return Cart.findOneAndUpdate({ customer: customerId }, { $setOnInsert: { customer: customerId, items: [] } }, { upsert: true, new: true });
}

export async function presentCart(customerId: string, context: CouponContext = {}) {
  await releaseExpiredPayments();
  const cart = await getOrCreateCart(customerId);
  const lines = [];
  let subtotal = 0;
  for (const item of cart.items) {
    const product = await Product.findById(item.product);
    if (!product) continue;
    const variant = item.variantId ? product.variants.id(item.variantId) : null;
    const price = unitPrice(product, variant);
    const available = availableQuantity(product, variant);
    const lineTotal = price == null ? 0 : money(price * item.quantity);
    subtotal += lineTotal;
    lines.push({
      id: item._id,
      productId: product._id,
      variantId: variant?._id ?? null,
      name: product.name,
      slug: product.slug,
      imageUrl: product.media[0]?.url ?? "",
      variantLabel: variant?.label ?? "",
      quantity: item.quantity,
      unitPrice: price,
      lineTotal,
      available,
      purchasable: price != null && product.status === "published" && product.sellMode !== "bulk",
    });
  }
  const priced = await priceCart(customerId, cart.couponCode, context);
  return { items: lines, ...priced };
}

type CouponContext = { paymentMethod?: string | null; postalCode?: string | null };
type CouponLine = { productId: string; categoryIds: string[]; divisionId: string; lineTotal: number; quantity: number };

async function priceCart(customerId: string, couponCode: string, context: CouponContext = {}) {
  const cart = await Cart.findOne({ customer: customerId });
  let subtotal = 0;
  const lines: { productId: string; categoryIds: string[]; divisionId: string; lineTotal: number; quantity: number }[] = [];
  for (const item of cart?.items ?? []) {
    const product = await Product.findById(item.product);
    if (!product) continue;
    const variant = item.variantId ? product.variants.id(item.variantId) : null;
    const price = unitPrice(product, variant);
    if (price == null) continue;
    const lineTotal = money(price * item.quantity);
    subtotal += lineTotal;
    lines.push({
      productId: String(product._id),
      categoryIds: product.categories.map(String),
      divisionId: String(product.division),
      lineTotal,
      quantity: item.quantity,
    });
  }
  let coupon: { code: string; discount: number; freeShipping: boolean } | null = null;
  let couponError = "";
  if (couponCode) {
    try {
      const result = await evaluateCoupon(couponCode, customerId, subtotal, lines, context);
      coupon = { code: result.code, discount: result.discount, freeShipping: result.freeShipping };
    } catch (error) {
      couponError = error instanceof HttpError ? error.message : "Invalid Coupon.";
    }
  }
  const discount = coupon?.discount ?? 0;
  const shippingRule = await readSetting("shipping", { flat: 0, freeAbove: null as number | null });
  const afterDiscount = Math.max(0, money(subtotal - discount));
  const shipping = coupon?.freeShipping || (shippingRule.freeAbove != null && afterDiscount >= shippingRule.freeAbove) ? 0 : Number(shippingRule.flat) || 0;
  const tax = 0;
  return {
    coupon: coupon ? { code: coupon.code, discount } : null,
    couponError,
    subtotal: money(subtotal),
    discount: money(discount),
    tax,
    shipping: money(shipping),
    total: money(afterDiscount + shipping + tax),
  };
}

async function evaluateCoupon(code: string, customerId: string, subtotal: number, lines: CouponLine[], context: CouponContext = {}) {
  const coupon = await Coupon.findOne({ code: code.trim().toUpperCase(), active: true });
  if (!coupon) throw new HttpError(400, "Invalid Coupon.");
  const now = new Date();
  if ((coupon.startsAt && coupon.startsAt > now) || (coupon.endsAt && coupon.endsAt < now)) throw new HttpError(400, "Coupon Expired.");
  if (subtotal < (coupon.minimumCartValue || 0)) throw new HttpError(400, "Minimum Order Amount Not Reached.");
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) throw new HttpError(400, "Coupon Usage Limit Reached.");
  const customerUses = await CouponUsage.countDocuments({ coupon: coupon._id, customer: customerId });
  if (coupon.perCustomerLimit != null && customerUses >= coupon.perCustomerLimit) throw new HttpError(400, "Coupon Usage Limit Reached.");
  if (coupon.firstOrderOnly) {
    const previous = await Order.countDocuments({ customer: customerId, fulfillmentStatus: { $ne: "cancelled" } });
    if (previous > 0) throw new HttpError(400, "Not Applicable to Selected Products.");
  }
  const eligible = lines.filter((line) => {
    if (coupon.excludedProducts.some((id: unknown) => String(id) === line.productId)) return false;
    if (coupon.products.length && !coupon.products.some((id: unknown) => String(id) === line.productId)) return false;
    if (coupon.categories.length && !line.categoryIds.some((id) => coupon.categories.some((category: unknown) => String(category) === id))) return false;
    if (coupon.divisions.length && !coupon.divisions.some((id: unknown) => String(id) === line.divisionId)) return false;
    return true;
  });
  if (!eligible.length) throw new HttpError(400, "Not Applicable to Selected Products.");
  const quantity = eligible.reduce((sum, line) => sum + line.quantity, 0);
  if ((coupon.minimumQuantity || 0) > 0 && quantity < coupon.minimumQuantity) {
    throw new HttpError(400, "Add more of the eligible products to use this coupon.");
  }
  if (coupon.paymentMethods?.length && context.paymentMethod && !coupon.paymentMethods.includes(context.paymentMethod)) {
    throw new HttpError(400, "This coupon does not apply to that payment method.");
  }
  if (coupon.postalCodes?.length && context.postalCode && !coupon.postalCodes.includes(context.postalCode)) {
    throw new HttpError(400, "This coupon does not apply to that pincode.");
  }
  const base = eligible.reduce((sum, line) => sum + line.lineTotal, 0);
  let discount = 0;
  if (coupon.discountType === "percentage") discount = base * (coupon.discountValue / 100);
  if (coupon.discountType === "fixed") discount = coupon.discountValue;
  if (coupon.discountType === "free_shipping") discount = 0;
  if (coupon.maximumDiscount != null) discount = Math.min(discount, coupon.maximumDiscount);
  discount = Math.min(base, money(discount));
  return { coupon, code: coupon.code, discount, freeShipping: coupon.discountType === "free_shipping" };
}

export async function addCartItem(customerId: string, productId: string, quantity: number, variantId?: string | null) {
  const { product, variant } = await loadCartProduct(productId, variantId);
  const minimum = variant?.minimumOrderQuantity || product.minimumOrderQuantity || 1;
  const qty = Math.max(minimum, quantity || minimum);
  const available = availableQuantity(product, variant);
  if (qty > available) throw new HttpError(400, "That quantity is not in stock.");
  const cart = await getOrCreateCart(customerId);
  const existing = cart.items.find((item: { product: unknown; variantId?: unknown }) => String(item.product) === String(product._id) && String(item.variantId ?? "") === String(variant?._id ?? ""));
  if (existing) {
    if (existing.quantity + qty > available) throw new HttpError(400, "That quantity is not in stock.");
    existing.quantity += qty;
  } else {
    cart.items.push({ product: product._id, variantId: variant?._id ?? null, quantity: qty });
  }
  await cart.save();
  return presentCart(customerId);
}

export async function updateCartItem(customerId: string, itemId: string, quantity: number) {
  const cart = await getOrCreateCart(customerId);
  const item = cart.items.id(itemId);
  if (!item) throw new HttpError(404, "Not found.");
  if (quantity <= 0) {
    item.deleteOne();
  } else {
    const { product, variant } = await loadCartProduct(String(item.product), item.variantId ? String(item.variantId) : null);
    if (quantity > availableQuantity(product, variant)) throw new HttpError(400, "That quantity is not in stock.");
    item.quantity = quantity;
  }
  await cart.save();
  return presentCart(customerId);
}

export async function removeCartItem(customerId: string, itemId: string) {
  const cart = await getOrCreateCart(customerId);
  const item = cart.items.id(itemId);
  if (item) item.deleteOne();
  await cart.save();
  return presentCart(customerId);
}

export async function applyCoupon(customerId: string, code: string) {
  const cart = await getOrCreateCart(customerId);
  await evaluateCoupon(code, customerId, (await priceCart(customerId, "")).subtotal, await cartLines(customerId));
  cart.couponCode = code.trim().toUpperCase();
  await cart.save();
  return presentCart(customerId);
}

async function cartLines(customerId: string) {
  const cart = await Cart.findOne({ customer: customerId });
  const lines = [];
  for (const item of cart?.items ?? []) {
    const product = await Product.findById(item.product);
    if (!product) continue;
    const variant = item.variantId ? product.variants.id(item.variantId) : null;
    const price = unitPrice(product, variant) ?? 0;
    lines.push({
      productId: String(product._id),
      categoryIds: product.categories.map(String),
      divisionId: String(product.division),
      lineTotal: money(price * item.quantity),
      quantity: item.quantity,
    });
  }
  return lines;
}

export async function clearCoupon(customerId: string) {
  const cart = await getOrCreateCart(customerId);
  cart.couponCode = "";
  await cart.save();
  return presentCart(customerId);
}

async function readSetting<T>(key: string, fallback: T): Promise<T> {
  const doc = await Setting.findOne({ key });
  return (doc?.value as T) ?? fallback;
}

export async function checkoutPreview(customerId: string, addressId?: string, paymentMethod?: string) {
  const address = addressId ? await Address.findOne({ _id: addressId, customer: customerId }) : null;
  const summary = await presentCart(customerId, { paymentMethod, postalCode: address?.postalCode });
  if (!summary.items.length) throw new HttpError(400, "Your cart is empty.");
  if (summary.items.some((item) => !item.purchasable || item.quantity > item.available)) {
    throw new HttpError(400, "Review the cart. A product price or stock level has changed.");
  }
  const cod = await codOptions(summary.total, addressId);
  const online = onlinePaymentsReady();
  return {
    ...summary,
    paymentMethods: [
      ...(cod.available ? [{ id: "cod", label: "Cash on delivery", fee: cod.fee }] : []),
      ...(online ? [{ id: "online", label: "Online payment", fee: 0 }] : []),
    ],
    selected: paymentMethod ?? null,
  };
}

async function codOptions(total: number, addressId?: string) {
  const setting = await readSetting("cod", { enabled: true, minimum: 0, maximum: null as number | null, fee: 0, postalCodes: [] as string[] });
  let available = setting.enabled !== false;
  if (total < Number(setting.minimum || 0)) available = false;
  if (setting.maximum != null && total > Number(setting.maximum)) available = false;
  if (addressId && setting.postalCodes?.length) {
    const address = await Address.findById(addressId);
    if (!address || !setting.postalCodes.includes(address.postalCode)) available = false;
  }
  return { available, fee: Number(setting.fee) || 0 };
}

export function onlinePaymentsReady() {
  return process.env.FEATURE_ONLINE_PAYMENTS === "true" && Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

async function reserveLine(productId: string, variantId: string | null, quantity: number) {
  if (!variantId) {
    const updated = await Product.findOneAndUpdate(
      { _id: productId, $expr: { $gte: [{ $subtract: ["$stockQuantity", "$reservedQuantity"] }, quantity] } },
      { $inc: { reservedQuantity: quantity } },
    );
    if (!updated) throw new HttpError(409, "That quantity is no longer in stock.");
    return;
  }
  const product = await Product.findById(productId);
  const variant = product?.variants.id(variantId);
  if (!variant || availableQuantity(product!, variant) < quantity) throw new HttpError(409, "That quantity is no longer in stock.");
  const result = await Product.updateOne(
    { _id: productId, "variants._id": variantId, "variants.reservedQuantity": variant.reservedQuantity },
    { $inc: { "variants.$.reservedQuantity": quantity } },
  );
  if (result.modifiedCount !== 1) throw new HttpError(409, "That quantity is no longer in stock.");
}

async function releaseLine(productId: string, variantId: string | null, quantity: number) {
  if (!variantId) {
    await Product.updateOne({ _id: productId, reservedQuantity: { $gte: quantity } }, { $inc: { reservedQuantity: -quantity } });
    return;
  }
  await Product.updateOne({ _id: productId, "variants._id": variantId }, { $inc: { "variants.$.reservedQuantity": -quantity } });
}

async function sellLine(productId: string, variantId: string | null, quantity: number) {
  if (!variantId) {
    await Product.updateOne(
      { _id: productId, stockQuantity: { $gte: quantity }, reservedQuantity: { $gte: quantity } },
      { $inc: { stockQuantity: -quantity, reservedQuantity: -quantity } },
    );
    return;
  }
  await Product.updateOne(
    { _id: productId, "variants._id": variantId },
    { $inc: { "variants.$.stockQuantity": -quantity, "variants.$.reservedQuantity": -quantity } },
  );
}

const ORDER_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const ORDER_DIGITS = "23456789";
const ORDER_MIX = ORDER_LETTERS + ORDER_DIGITS;

function mixedBlock(length: number) {
  const chars = Array.from({ length }, () => ORDER_MIX[randomInt(ORDER_MIX.length)]);
  if (!chars.some((char) => ORDER_DIGITS.includes(char))) chars[randomInt(length)] = ORDER_DIGITS[randomInt(ORDER_DIGITS.length)];
  if (!chars.some((char) => ORDER_LETTERS.includes(char))) chars[randomInt(length)] = ORDER_LETTERS[randomInt(ORDER_LETTERS.length)];
  return chars.join("");
}

async function nextOrderNumber() {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const orderNumber = `VED-${mixedBlock(4)}-${mixedBlock(4)}`;
    const existing = await Order.exists({ orderNumber });
    if (!existing) return orderNumber;
  }
  throw new HttpError(500, "An order number could not be assigned.");
}

export async function placeOrder(customerId: string, input: { addressId: string; paymentMethod: "cod" | "online"; note?: string }) {
  await releaseExpiredPayments();
  const customer = await Customer.findById(customerId);
  if (!customer) throw new HttpError(401, "Authentication is required.");
  const address = await Address.findOne({ _id: input.addressId, customer: customerId });
  if (!address) throw new HttpError(400, "Choose a delivery address.");
  const summary = await checkoutPreview(customerId, input.addressId, input.paymentMethod);
  const method = summary.paymentMethods.find((item) => item.id === input.paymentMethod);
  if (!method) throw new HttpError(400, "That payment method is not available.");
  const cart = await Cart.findOne({ customer: customerId });
  if (!cart?.items.length) throw new HttpError(400, "Your cart is empty.");
  if (cart.couponCode && !summary.coupon) throw new HttpError(400, summary.couponError || "This coupon does not apply to this order.");

  const reserved: { productId: string; variantId: string | null; quantity: number }[] = [];
  let createdId: string | null = null;
  try {
    const items = [];
    for (const item of cart.items) {
      const product = await Product.findById(item.product);
      if (!product) throw new HttpError(400, "A product in the cart is no longer available.");
      const variant = item.variantId ? product.variants.id(item.variantId) : null;
      const price = unitPrice(product, variant);
      if (price == null) throw new HttpError(400, "A product price is no longer confirmed.");
      await reserveLine(String(product._id), variant ? String(variant._id) : null, item.quantity);
      reserved.push({ productId: String(product._id), variantId: variant ? String(variant._id) : null, quantity: item.quantity });
      await InventoryMovement.create({ product: product._id, variantId: variant?._id ?? null, type: "reserved", quantity: item.quantity, reason: "order" });
      items.push({
        product: product._id,
        variantId: variant?._id ?? null,
        name: product.name,
        sku: variant?.sku || product.sku,
        variantLabel: variant?.label ?? "",
        imageUrl: product.media[0]?.url ?? "",
        unitPrice: price,
        quantity: item.quantity,
        lineTotal: money(price * item.quantity),
      });
    }
    const fee = input.paymentMethod === "cod" ? method.fee : 0;
    const order = await Order.create({
      orderNumber: await nextOrderNumber(),
      customer: customerId,
      items,
      shippingAddress: {
        fullName: address.fullName,
        phone: address.phone,
        line1: address.line1,
        line2: address.line2,
        area: address.area,
        landmark: address.landmark,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
        addressType: address.addressType,
      },
      subtotal: summary.subtotal,
      discount: summary.discount,
      tax: summary.tax,
      shipping: money(summary.shipping + fee),
      total: money(summary.total + fee),
      couponCode: summary.coupon?.code ?? "",
      paymentMethod: input.paymentMethod,
      paymentStatus: input.paymentMethod === "cod" ? "unpaid" : "pending",
      fulfillmentStatus: "pending",
      customerNote: input.note ?? "",
      inventoryState: "reserved",
      paymentExpiresAt: input.paymentMethod === "online" ? new Date(Date.now() + 30 * 60 * 1000) : null,
      history: [{ from: "", to: "pending", at: new Date(), by: "customer", remarks: "Order placed" }],
    });
    createdId = String(order._id);
    if (summary.coupon?.code) {
      const coupon = await Coupon.findOneAndUpdate(
        { code: summary.coupon.code, active: true, $or: [{ usageLimit: null }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }] },
        { $inc: { usedCount: 1 } },
      );
      if (!coupon) throw new HttpError(400, "Coupon Usage Limit Reached.");
      await CouponUsage.create({ coupon: coupon._id, customer: customerId, order: order._id });
    }
    let payment = null;
    if (input.paymentMethod === "online") payment = await createGatewayOrder(order);
    cart.items = [];
    cart.couponCode = "";
    await cart.save();
    await notifyCustomer(customerId, "order-placed", "Order placed", `${order.orderNumber} has been placed.`);
    await Notification.create({ audience: "admin", channel: "in_app", template: "new-order", title: "New order", body: order.orderNumber, status: "sent" });
    return { order: presentOrder(order), payment };
  } catch (error) {
    for (const line of reserved) await releaseLine(line.productId, line.variantId, line.quantity);
    if (createdId) await Order.deleteOne({ _id: createdId });
    throw error;
  }
}

function presentOrder(order: {
  _id: Id;
  orderNumber: string;
  items: { product?: unknown; name: string; sku: string; variantLabel?: string; imageUrl?: string; unitPrice: number; quantity: number; lineTotal: number }[];
  shippingAddress: unknown;
  subtotal: number;
  discount: number;
  tax: number;
  shipping: number;
  total: number;
  couponCode?: string;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  history?: unknown[];
  createdAt?: Date;
  customerNote?: string;
}) {
  return {
    id: order._id,
    orderNumber: order.orderNumber,
    items: order.items.map((item) => ({
      productId: item.product ? String(item.product) : "",
      name: item.name,
      sku: item.sku,
      variantLabel: item.variantLabel ?? "",
      imageUrl: item.imageUrl ?? "",
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    shippingAddress: order.shippingAddress,
    subtotal: order.subtotal,
    discount: order.discount,
    tax: order.tax,
    shipping: order.shipping,
    total: order.total,
    couponCode: order.couponCode ?? "",
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    history: order.history ?? [],
    createdAt: order.createdAt,
    customerNote: order.customerNote ?? "",
  };
}

async function createGatewayOrder(order: { _id: Id; orderNumber: string; total: number }) {
  const key = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key || !secret) throw new HttpError(503, "Online payment is not configured.");
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amount: Math.round(order.total * 100), currency: "INR", receipt: order.orderNumber }),
  });
  if (!response.ok) throw new HttpError(502, "The payment provider could not start this payment.");
  const body = (await response.json()) as { id: string };
  await Payment.create({ order: order._id, provider: "razorpay", providerOrderId: body.id, amount: order.total, status: "pending" });
  return { provider: "razorpay", keyId: key, orderId: body.id, amount: Math.round(order.total * 100), currency: "INR" };
}

export function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function markOrderPaid(orderId: string, paymentId: string, providerOrderId: string) {
  const order = await Order.findById(orderId);
  if (!order || order.paymentStatus === "paid") return order;
  order.paymentStatus = "paid";
  if (order.fulfillmentStatus === "pending") {
    order.fulfillmentStatus = "confirmed";
    order.history.push({ from: "pending", to: "confirmed", at: new Date(), by: "payment", remarks: "Payment verified" });
  }
  await order.save();
  await Payment.findOneAndUpdate({ order: order._id, providerOrderId }, { status: "paid", providerPaymentId: paymentId });
  return order;
}

export async function releaseExpiredPayments() {
  const expired = await Order.find({ paymentMethod: "online", paymentStatus: "pending", paymentExpiresAt: { $lt: new Date() }, inventoryState: "reserved" });
  for (const order of expired) {
    for (const item of order.items) await releaseLine(String(item.product), item.variantId ? String(item.variantId) : null, item.quantity);
    order.inventoryState = "released";
    order.paymentStatus = "failed";
    order.fulfillmentStatus = "cancelled";
    order.history.push({ from: "pending", to: "cancelled", at: new Date(), by: "system", remarks: "Payment was not completed" });
    await order.save();
  }
}

export async function customerOrders(customerId: string) {
  const orders = await Order.find({ customer: customerId }).sort({ createdAt: -1 });
  const rows = [];
  for (const order of orders) {
    const shipment = await Shipment.findOne({ order: order._id }).sort({ createdAt: -1 });
    rows.push({
      ...presentOrder(order),
      shipment: shipment
        ? { courierName: shipment.courierName, trackingNumber: shipment.trackingNumber, trackingUrl: shipment.trackingUrl }
        : null,
    });
  }
  return rows;
}

export async function customerOrder(customerId: string, orderId: string) {
  const order = await Order.findOne({ _id: orderId, customer: customerId });
  if (!order) throw new HttpError(404, "Not found.");
  const shipment = await Shipment.findOne({ order: order._id }).sort({ createdAt: -1 });
  const reviews = await Review.find({ customer: customerId, order: order._id }).select("product status");
  return {
    ...presentOrder(order),
    shipment: shipment ? { courierName: shipment.courierName, trackingNumber: shipment.trackingNumber, trackingUrl: shipment.trackingUrl, dispatchedAt: shipment.dispatchedAt } : null,
    reviews: reviews.map((review) => ({ productId: String(review.product), status: review.status })),
  };
}

export async function cancelCustomerOrder(customerId: string, orderId: string) {
  const order = await Order.findOne({ _id: orderId, customer: customerId });
  if (!order) throw new HttpError(404, "Not found.");
  if (!["pending", "confirmed", "processing"].includes(order.fulfillmentStatus) || !canTransitionOrder(order.fulfillmentStatus as OrderStatus, "cancelled")) {
    throw new HttpError(400, "This order can no longer be cancelled once it is packed.");
  }
  if (order.inventoryState === "reserved") {
    for (const item of order.items) await releaseLine(String(item.product), item.variantId ? String(item.variantId) : null, item.quantity);
    order.inventoryState = "released";
  }
  order.history.push({ from: order.fulfillmentStatus, to: "cancelled", at: new Date(), by: "customer", remarks: "Cancelled by customer" });
  order.fulfillmentStatus = "cancelled";
  await order.save();
  return presentOrder(order);
}

export async function reorder(customerId: string, orderId: string) {
  const order = await Order.findOne({ _id: orderId, customer: customerId });
  if (!order) throw new HttpError(404, "Not found.");
  const skipped: string[] = [];
  for (const item of order.items) {
    try {
      await addCartItem(customerId, String(item.product), item.quantity, item.variantId ? String(item.variantId) : null);
    } catch {
      skipped.push(item.name);
    }
  }
  return { cart: await presentCart(customerId), skipped };
}

export function assertTrackingUrl(value: string) {
  if (!value) return "";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, "Enter a valid tracking link.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new HttpError(400, "Enter a valid tracking link.");
  return url.toString();
}

export async function transitionOrder(orderId: string, to: OrderStatus, actor: string, remarks = "", shipment?: { courierName: string; trackingNumber?: string; trackingUrl?: string; courierWebsite?: string }) {
  const order = await Order.findById(orderId);
  if (!order) throw new HttpError(404, "Not found.");
  const from = order.fulfillmentStatus as OrderStatus;
  if (!canTransitionOrder(from, to)) throw new HttpError(400, "That status change is not allowed.");
  if (["dispatched", "shipped", "out_for_delivery"].includes(to)) {
    const existing = await Shipment.findOne({ order: order._id });
    if (!existing && !shipment?.courierName) throw new HttpError(400, "Add the courier details before dispatch.");
    if (shipment?.courierName) {
      const trackingUrl = assertTrackingUrl(shipment.trackingUrl || "");
      await Shipment.findOneAndUpdate(
        { order: order._id },
        {
          $set: {
            courierName: shipment.courierName,
            courierWebsite: shipment.courierWebsite ?? "",
            trackingNumber: shipment.trackingNumber ?? "",
            trackingUrl,
            dispatchedAt: new Date(),
          },
          $push: { history: { trackingNumber: shipment.trackingNumber ?? "", trackingUrl, at: new Date(), by: actor } },
        },
        { upsert: true },
      );
    }
  }
  if (to === "dispatched" && order.inventoryState === "reserved") {
    for (const item of order.items) {
      await sellLine(String(item.product), item.variantId ? String(item.variantId) : null, item.quantity);
      await InventoryMovement.create({ product: item.product, variantId: item.variantId, type: "sold", quantity: item.quantity, reason: "dispatched", order: order._id });
    }
    order.inventoryState = "sold";
  }
  if (to === "cancelled" && order.inventoryState === "reserved") {
    for (const item of order.items) await releaseLine(String(item.product), item.variantId ? String(item.variantId) : null, item.quantity);
    order.inventoryState = "released";
  }
  order.history.push({ from, to, at: new Date(), by: actor, remarks });
  order.fulfillmentStatus = to;
  await order.save();
  await notifyCustomer(String(order.customer), "order-status", "Order update", `${order.orderNumber} is now ${to.replaceAll("_", " ")}.`);
  return presentOrder(order);
}

export async function adjustInventory(productId: string, quantity: number, reason: string, actorId: string, variantId?: string) {
  const product = await Product.findById(productId);
  if (!product) throw new HttpError(404, "Not found.");
  if (variantId) {
    const variant = product.variants.id(variantId);
    if (!variant) throw new HttpError(404, "Not found.");
    if (variant.stockQuantity + quantity < variant.reservedQuantity) throw new HttpError(400, "Stock cannot fall below the reserved quantity.");
    variant.stockQuantity += quantity;
  } else {
    if (product.stockQuantity + quantity < product.reservedQuantity) throw new HttpError(400, "Stock cannot fall below the reserved quantity.");
    product.stockQuantity += quantity;
  }
  const available = variantId ? availableQuantity(product, product.variants.id(variantId)) : availableQuantity(product);
  if (available <= 0) product.availability = "out_of_stock";
  else if (available <= product.lowStockThreshold) product.availability = "low_stock";
  else if (product.availability === "out_of_stock" || product.availability === "low_stock") product.availability = "in_stock";
  await product.save();
  await InventoryMovement.create({ product: product._id, variantId: variantId ?? null, type: "adjustment", quantity, reason, actorId });
  if (available <= product.lowStockThreshold) {
    await Notification.create({ audience: "admin", channel: "in_app", template: "low-stock", title: "Low stock", body: product.name, status: "sent" });
  }
  return presentProduct(product, true);
}

export async function wishlistProducts(customerId: string) {
  const ids: string[] = await wishlistIds(customerId);
  if (!ids.length) return [];
  const products = await Product.find({ _id: { $in: ids }, status: "published" }).populate("division").populate("categories");
  const order = new Map<string, number>(ids.map((id, index) => [id, index]));
  return products
    .sort((a, b) => (order.get(String(a._id)) ?? 0) - (order.get(String(b._id)) ?? 0))
    .map((item) => presentProduct(item));
}

export async function submitReview(customerId: string, productId: string, orderId: string, input: { format?: "text" | "image" | "video"; rating: number; title?: string; body: string; media?: { url: string; kind: "image" | "video" }[]; showName?: boolean; showCity?: boolean; city?: string }) {
  if (!/^[a-f\d]{24}$/i.test(productId) || !/^[a-f\d]{24}$/i.test(orderId)) throw new HttpError(400, "Choose the delivered product you want to review.");
  const product = await Product.findById(productId);
  if (!product) throw new HttpError(404, "This product is no longer listed.");
  const purchased = await Order.findOne({
    _id: orderId,
    customer: customerId,
    fulfillmentStatus: "delivered",
    "items.product": productId,
  });
  if (!purchased) throw new HttpError(403, "A review opens after this order is delivered.");
  const format = input.format ?? (input.media?.some((item) => item.kind === "video") ? "video" : input.media?.length ? "image" : "text");
  if (format === "text" && input.body.trim().length < 12) throw new HttpError(400, "Enter your review.");
  if (format === "image" && !(input.media ?? []).some((item) => item.kind === "image")) throw new HttpError(400, "Add a photo.");
  if (format === "video" && !(input.media ?? []).some((item) => item.kind === "video")) throw new HttpError(400, "Add a video.");
  if ((input.media?.length ?? 0) > 4) throw new HttpError(400, "You can attach up to four files.");
  const existing = await Review.findOne({ customer: customerId, product: productId, order: purchased._id });
  if (existing) throw new HttpError(409, "A review for this product on this order has already been submitted.");
  const customer = await Customer.findById(customerId).select("fullName");
  const review = await Review.create({
    product: productId,
    customer: customerId,
    order: purchased._id,
    authorName: input.showName ? customer?.fullName ?? "" : "",
    format,
    rating: input.rating,
    title: input.title ?? "",
    body: input.body,
    media: format === "text" ? [] : input.media ?? [],
    verifiedPurchase: true,
    showName: Boolean(input.showName),
    showCity: Boolean(input.showCity),
    city: input.city ?? "",
    status: "pending",
  });
  await Notification.create({ audience: "admin", channel: "in_app", template: "review-pending", title: "Review awaiting approval", body: productId, status: "sent" });
  return { id: review._id, status: review.status };
}

export async function activeAnnouncements() {
  const now = new Date();
  return Announcement.find({
    active: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  }).sort({ displayOrder: 1 });
}

function offerWindow(now: Date) {
  return {
    status: "published",
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  };
}

function presentPublicOffer(offer: {
  _id: unknown;
  title: string;
  slug: string;
  description?: string;
  terms?: string;
  offerType: string;
  bannerUrl?: string;
  startsAt?: Date | null;
  endsAt?: Date | null;
  minimumCartValue?: number;
  minimumQuantity?: number;
  firstOrderOnly?: boolean;
  paymentMethods?: string[];
  postalCodes?: string[];
  coupon?: unknown;
  products?: { _id?: unknown; name?: string }[];
  divisions?: { _id?: unknown; name?: string }[];
}) {
  const coupon = offer.coupon && typeof offer.coupon === "object" && "code" in offer.coupon ? String((offer.coupon as { code?: string }).code ?? "") : "";
  return {
    _id: offer._id,
    id: offer._id,
    title: offer.title,
    slug: offer.slug,
    description: offer.description ?? "",
    terms: offer.terms ?? "",
    offerType: offer.offerType,
    bannerUrl: offer.bannerUrl ?? "",
    startsAt: offer.startsAt ?? null,
    endsAt: offer.endsAt ?? null,
    couponCode: coupon,
    minimumCartValue: offer.minimumCartValue ?? 0,
    minimumQuantity: offer.minimumQuantity ?? 0,
    firstOrderOnly: Boolean(offer.firstOrderOnly),
    paymentMethods: offer.paymentMethods ?? [],
    postalCodes: offer.postalCodes ?? [],
    products: (offer.products ?? []).map((item) => ({ id: String(item._id ?? item), name: item.name ?? "" })),
    divisions: (offer.divisions ?? []).map((item) => ({ id: String(item._id ?? item), name: item.name ?? "" })),
  };
}

export async function publishedOffer(slug: string) {
  const offer = await Offer.findOne({ ...offerWindow(new Date()), slug }).populate("coupon", "code").populate("products", "name").populate("divisions", "name");
  if (!offer) throw new HttpError(404, "Not found.");
  return presentPublicOffer(offer);
}

export async function publishedOffers() {
  const offers = await Offer.find(offerWindow(new Date())).sort({ priority: -1 }).populate("coupon", "code").populate("products", "name").populate("divisions", "name");
  return offers.map((offer) => presentPublicOffer(offer));
}

export async function saveInquiry(input: {
  fullName: string;
  company?: string;
  email: string;
  phone: string;
  country: string;
  division?: string;
  productOfInterest?: string;
  estimatedQuantity?: string;
  inquiryType?: string;
  message: string;
}) {
  const inquiry = await Inquiry.create({ ...input, status: "new" });
  await Notification.create({ audience: "admin", channel: "in_app", template: "new-inquiry", title: "New inquiry", body: input.fullName, status: "sent" });
  return { id: inquiry._id };
}

export async function wishlistIds(customerId: string) {
  const wishlist = await Wishlist.findOne({ customer: customerId });
  return (wishlist?.items ?? []).map((item: { product: unknown }) => String(item.product));
}

export async function toggleWishlist(customerId: string, productId: string) {
  const product = await Product.findOne({ _id: productId, status: "published" });
  if (!product) throw new HttpError(404, "Not found.");
  const wishlist = await Wishlist.findOneAndUpdate({ customer: customerId }, { $setOnInsert: { customer: customerId, items: [] } }, { upsert: true, new: true });
  const existing = wishlist.items.find((item: { product: unknown }) => String(item.product) === productId);
  if (existing) existing.deleteOne();
  else wishlist.items.push({ product: product._id });
  await wishlist.save();
  return wishlistIds(customerId);
}

export async function recordAudit(actorId: string, action: string, targetType: string, targetId: string) {
  await AuditLog.create({ actorId, actorType: "admin", action, targetType, targetId });
}

export function safeUploadName(original: string) {
  const extension = original.split(".").pop()?.toLowerCase() ?? "bin";
  return `${Date.now()}-${randomBytes(6).toString("hex")}.${extension}`;
}

export async function dashboardSummary(from: Date, to: Date) {
  const orders = await Order.find({ createdAt: { $gte: from, $lte: to } });
  const paid = orders.filter((order) => order.fulfillmentStatus !== "cancelled");
  const revenue = paid.reduce((sum, order) => sum + order.total, 0);
  const customers = await Customer.countDocuments({ createdAt: { $gte: from, $lte: to } });
  const byStatus: Record<string, number> = {};
  for (const order of orders) byStatus[order.fulfillmentStatus] = (byStatus[order.fulfillmentStatus] ?? 0) + 1;
  const productTotals = new Map<string, { name: string; quantity: number; revenue: number }>();
  for (const order of paid) {
    for (const item of order.items) {
      const current = productTotals.get(item.name) ?? { name: item.name, quantity: 0, revenue: 0 };
      current.quantity += item.quantity;
      current.revenue += item.lineTotal;
      productTotals.set(item.name, current);
    }
  }
  return {
    revenue: money(revenue),
    orders: orders.length,
    pendingOrders: byStatus.pending ?? 0,
    processingOrders: (byStatus.processing ?? 0) + (byStatus.confirmed ?? 0) + (byStatus.packed ?? 0),
    deliveredOrders: byStatus.delivered ?? 0,
    customers: await Customer.countDocuments(),
    newCustomers: customers,
    products: await Product.countDocuments(),
    activeProducts: await Product.countDocuments({ status: "published" }),
    lowStock: await Product.countDocuments({ availability: { $in: ["low_stock", "out_of_stock"] } }),
    newInquiries: await Inquiry.countDocuments({ status: "new" }),
    pendingReviews: await Review.countDocuments({ status: "pending" }),
    ordersByStatus: byStatus,
    topProducts: [...productTotals.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5),
    recentOrders: (await Order.find().sort({ createdAt: -1 }).limit(6).select("orderNumber total fulfillmentStatus createdAt")).map((order) => ({
      id: String(order._id),
      orderNumber: order.orderNumber,
      total: order.total,
      fulfillmentStatus: order.fulfillmentStatus,
      createdAt: order.createdAt,
    })),
    lowStockProducts: (await Product.find({ availability: { $in: ["low_stock", "out_of_stock"] } }).sort({ updatedAt: -1 }).limit(6).select("name sku availability stockQuantity")).map((product) => ({
      id: String(product._id),
      name: product.name,
      sku: product.sku,
      availability: product.availability,
      stockQuantity: product.stockQuantity,
    })),
    recentReviews: (await Review.find({ status: "pending" }).sort({ createdAt: -1 }).limit(6).populate("product", "name").populate("customer", "fullName")).map((review) => ({
      id: String(review._id),
      rating: review.rating,
      title: review.title,
      body: review.body,
      createdAt: review.createdAt,
      product: (review.product as { name?: string } | null)?.name ?? "",
      customer: (review.customer as { fullName?: string } | null)?.fullName || review.authorName || "",
    })),
  };
}

export async function featuredReviews() {
  const reviews = await Review.find({ status: "approved", featured: true }).sort({ createdAt: -1 }).limit(8).populate("customer", "fullName").populate({ path: "product", select: "name division", populate: { path: "division", select: "name" } });
  return reviews.map((review) => {
    const product = review.product as { name?: string; division?: { name?: string } } | null;
    const customer = review.customer as { fullName?: string } | null;
    const format = review.format === "image" || review.format === "video"
      ? review.format
      : review.media?.some((item: { kind?: string }) => item.kind === "video")
        ? "video"
        : review.media?.length
          ? "image"
          : "text";
    return {
      id: String(review._id),
      name: review.authorName?.trim() || (review.showName && customer?.fullName ? customer.fullName : "VEDORA customer"),
      location: review.showCity ? review.city : "",
      division: product?.name || product?.division?.name || "VEDORA",
      quote: review.body,
      title: review.title ?? "",
      rating: review.rating,
      format,
      media: review.media ?? [],
      verifiedPurchase: Boolean(review.verifiedPurchase),
    };
  });
}
