import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextFunction, Request, Response, Router } from "express";
import { Router as createRouter } from "express";
import multer from "multer";
import { ORDER_STATUSES, type OrderStatus } from "../../../shared/order-lifecycle";
import { PERMISSIONS, type Permission } from "../../../shared/permissions";
import { AdminUser, Role, Setting } from "../models/access";
import { Category, Division, Product } from "../models/catalog";
import { Address, Cart, Customer, Order, Wishlist } from "../models/commerce";
import { Announcement, Coupon, Inquiry, Offer, Review } from "../models/engagement";
import { Banner, Faq, NewsletterSubscriber, Shipment, WebsiteContent } from "../models/operations";
import {
  activeAnnouncements,
  addCartItem,
  adjustInventory,
  applyCoupon,
  cancelCustomerOrder,
  checkoutPreview,
  clearCoupon,
  confirmEmailVerification,
  customerOrder,
  customerOrders,
  dashboardSummary,
  featuredReviews,
  getPublicProduct,
  listPublicProducts,
  placeOrder,
  presentCart,
  presentCustomer,
  presentProduct,
  publishedOffer,
  publishedOffers,
  requestEmailVerification,
  recordAudit,
  removeCartItem,
  reorder,
  safeUploadName,
  saveInquiry,
  sendLoginOtp,
  submitReview,
  toggleWishlist,
  transitionOrder,
  updateCartItem,
  verifyLoginOtp,
  verifyRazorpaySignature,
  markOrderPaid,
  wishlistIds,
  wishlistProducts,
} from "../lib/commerce";
import { addressInput, announcementInput, codSettingsInput, companySettingsInput, couponInput, customerAdminInput, faqInput, inquiryAdminInput, inventoryInput, offerInput, pageContentInput, profileInput, reviewAdminInput, reviewSubmission, shippingSettingsInput, staffInput } from "../lib/forms";
import { invoiceHtml, invoicePdf, type InvoiceSource } from "../lib/invoice";
import {
  HttpError,
  checkPassword,
  clearSessionCookies,
  cookieNames,
  hashPassword,
  issueSession,
  readAccess,
  revokeSession,
  rotateRefresh,
} from "../lib/security";

function param(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 4 },
});

const allowedUploads = new Set(["image/jpeg", "image/png", "image/webp", "video/mp4"]);

function wrap(fn: (req: Request, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

async function customerId(req: Request) {
  const token = readAccess(req.cookies?.[cookieNames("customer").access], "customer");
  const customer = await Customer.findById(token.sub);
  if (!customer || customer.status !== "active") throw new HttpError(401, "Authentication is required.");
  return { id: token.sub, sessionId: token.sid, customer };
}

async function adminActor(req: Request, permission?: Permission) {
  const token = readAccess(req.cookies?.[cookieNames("admin").access], "admin");
  const admin = await AdminUser.findById(token.sub).populate("role");
  if (!admin || admin.status !== "active") throw new HttpError(401, "Authentication is required.");
  const permissions = ((admin.role as { permissions?: string[] } | null)?.permissions ?? []) as string[];
  if (permission && !permissions.includes(permission)) throw new HttpError(403, "You do not have permission for this action.");
  return { id: token.sub, sessionId: token.sid, admin, permissions };
}

export function publicRouter() {
  const router = createRouter();
  router.get("/products", wrap(async (req, res) => {
    res.json({ ok: true, data: await listPublicProducts(req.query as Record<string, string>) });
  }));
  router.get("/products/:slug", wrap(async (req, res) => {
    res.json({ ok: true, data: await getPublicProduct(param(req.params.slug)) });
  }));
  router.get("/products/:id/reviews", wrap(async (req, res) => {
    const product = await getPublicProduct(param(req.params.id));
    res.json({ ok: true, data: product.reviews });
  }));
  router.get("/categories", wrap(async (_req, res) => {
    const categories = await Category.find({ active: true }).sort({ displayOrder: 1 }).populate("division", "slug name");
    res.json({ ok: true, data: categories });
  }));
  router.get("/divisions", wrap(async (_req, res) => {
    res.json({ ok: true, data: await Division.find({ active: true }).sort({ displayOrder: 1 }) });
  }));
  router.get("/offers", wrap(async (_req, res) => {
    res.json({ ok: true, data: await publishedOffers() });
  }));
  router.get("/offers/:slug", wrap(async (req, res) => {
    res.json({ ok: true, data: await publishedOffer(param(req.params.slug)) });
  }));
  router.get("/announcements", wrap(async (_req, res) => {
    res.json({ ok: true, data: await activeAnnouncements() });
  }));
  router.get("/banners", wrap(async (_req, res) => {
    const now = new Date();
    const banners = await Banner.find({ active: true, $or: [{ startsAt: null }, { startsAt: { $lte: now } }] }).sort({ displayOrder: 1 });
    res.json({ ok: true, data: banners });
  }));
  router.get("/faqs", wrap(async (_req, res) => {
    res.json({ ok: true, data: await Faq.find({ active: true }).sort({ displayOrder: 1 }) });
  }));
  router.get("/content/:key", wrap(async (req, res) => {
    const content = await WebsiteContent.findOne({ key: param(req.params.key), status: "published" });
    res.json({ ok: true, data: content });
  }));
  router.post("/inquiries", wrap(async (req, res) => {
    const body = req.body ?? {};
    if (!body.fullName || !body.email || !body.phone || !body.country || !body.message) {
      throw new HttpError(400, "Please complete the inquiry.");
    }
    res.status(201).json({ ok: true, data: await saveInquiry(body) });
  }));
  router.post("/newsletter/subscribe", wrap(async (req, res) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    if (!email.includes("@")) throw new HttpError(400, "Enter a valid email address.");
    await NewsletterSubscriber.updateOne({ email }, { $set: { consentAt: new Date(), unsubscribedAt: null } }, { upsert: true });
    res.json({ ok: true, data: { subscribed: true } });
  }));
  return router;
}

export function authRouter() {
  const router = createRouter();
  router.post("/send-otp", wrap(async (req, res) => {
    res.json({ ok: true, data: await sendLoginOtp(String(req.body?.phone ?? ""), req.body?.countryCode, req.ip) });
  }));
  router.post("/verify-otp", wrap(async (req, res) => {
    const customer = await verifyLoginOtp(String(req.body?.phone ?? ""), String(req.body?.code ?? ""), req.body?.countryCode, {
      fullName: req.body?.fullName,
      email: req.body?.email,
    });
    await issueSession("customer", String(customer._id), res);
    res.json({ ok: true, data: presentCustomer(customer) });
  }));
  router.post("/refresh", wrap(async (req, res) => {
    await rotateRefresh(req.cookies?.[cookieNames("customer").refresh], "customer", res);
    res.json({ ok: true, data: { refreshed: true } });
  }));
  router.post("/logout", wrap(async (req, res) => {
    const token = req.cookies?.[cookieNames("customer").access];
    try {
      const access = readAccess(token, "customer");
      await revokeSession(access.sid);
    } catch {
      // Clearing the cookie is enough when the access token has already expired.
    }
    clearSessionCookies("customer", res);
    res.json({ ok: true, data: { loggedOut: true } });
  }));
  router.get("/me", wrap(async (req, res) => {
    const actor = await customerId(req);
    res.json({ ok: true, data: presentCustomer(actor.customer) });
  }));
  return router;
}

export function customerRouter() {
  const router = createRouter();
  router.use((req, _res, next) => {
    customerId(req).then((actor) => {
      req.customerId = actor.id;
      next();
    }).catch(next);
  });
  router.get("/profile", wrap(async (req, res) => {
    const customer = await Customer.findById(req.customerId);
    res.json({ ok: true, data: presentCustomer(customer!) });
  }));
  router.patch("/profile", wrap(async (req, res) => {
    const customer = await Customer.findById(req.customerId);
    if (!customer) throw new HttpError(401, "Authentication is required.");
    const profile = profileInput(req.body ?? {});
    if (customer.email !== profile.email) {
      customer.emailVerifiedAt = null;
      customer.emailCodeHash = "";
      customer.emailCodeExpiresAt = null;
    }
    customer.fullName = profile.fullName;
    customer.email = profile.email;
    await customer.save();
    res.json({ ok: true, data: presentCustomer(customer) });
  }));
  router.post("/email/send", wrap(async (req, res) => {
    res.json({ ok: true, data: await requestEmailVerification(req.customerId!) });
  }));
  router.post("/email/verify", wrap(async (req, res) => {
    res.json({ ok: true, data: await confirmEmailVerification(req.customerId!, String(req.body?.code ?? "")) });
  }));
  router.get("/addresses", wrap(async (req, res) => {
    res.json({ ok: true, data: await Address.find({ customer: req.customerId }).sort({ isDefault: -1, createdAt: -1 }) });
  }));
  router.post("/addresses", wrap(async (req, res) => {
    const address = await saveAddress(req.customerId!, req.body);
    res.status(201).json({ ok: true, data: address });
  }));
  router.patch("/addresses/:id", wrap(async (req, res) => {
    const address = await Address.findOne({ _id: param(req.params.id), customer: req.customerId });
    if (!address) throw new HttpError(404, "Not found.");
    Object.assign(address, addressFields(req.body));
    if (req.body?.isDefault) {
      await Address.updateMany({ customer: req.customerId }, { $set: { isDefault: false } });
      address.isDefault = true;
    }
    await address.save();
    res.json({ ok: true, data: address });
  }));
  router.delete("/addresses/:id", wrap(async (req, res) => {
    await Address.deleteOne({ _id: param(req.params.id), customer: req.customerId });
    res.json({ ok: true, data: { deleted: true } });
  }));
  router.get("/orders", wrap(async (req, res) => {
    res.json({ ok: true, data: await customerOrders(req.customerId!) });
  }));
  router.get("/orders/:id", wrap(async (req, res) => {
    res.json({ ok: true, data: await customerOrder(req.customerId!, param(req.params.id)) });
  }));
  router.post("/orders/:id/cancel", wrap(async (req, res) => {
    res.json({ ok: true, data: await cancelCustomerOrder(req.customerId!, param(req.params.id)) });
  }));
  router.post("/orders/:id/reorder", wrap(async (req, res) => {
    res.json({ ok: true, data: await reorder(req.customerId!, param(req.params.id)) });
  }));
  router.get("/orders/:id/invoice", wrap(async (req, res) => {
    const order = await customerOrder(req.customerId!, param(req.params.id));
    const company = await Setting.findOne({ key: "company" });
    const gstin = typeof company?.value?.gstin === "string" ? company.value.gstin : "";
    if (req.query.format === "pdf") {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${order.orderNumber}.pdf"`);
      res.send(invoicePdf(order as InvoiceSource, gstin));
      return;
    }
    res.type("html").send(invoiceHtml(order as InvoiceSource, gstin));
  }));
  router.get("/wishlist", wrap(async (req, res) => {
    res.json({ ok: true, data: await wishlistIds(req.customerId!) });
  }));
  router.get("/wishlist/products", wrap(async (req, res) => {
    res.json({ ok: true, data: await wishlistProducts(req.customerId!) });
  }));
  router.post("/wishlist", wrap(async (req, res) => {
    res.json({ ok: true, data: await toggleWishlist(req.customerId!, String(req.body?.productId ?? "")) });
  }));
  router.delete("/wishlist/:productId", wrap(async (req, res) => {
    res.json({ ok: true, data: await toggleWishlist(req.customerId!, param(req.params.productId)) });
  }));
  router.get("/notifications", wrap(async (req, res) => {
    const { Notification } = await import("../models/operations");
    res.json({ ok: true, data: await Notification.find({ audience: "customer", recipientId: req.customerId }).sort({ createdAt: -1 }).limit(30) });
  }));
  router.get("/reviews", wrap(async (req, res) => {
    res.json({ ok: true, data: await Review.find({ customer: req.customerId }).sort({ createdAt: -1 }) });
  }));
  router.patch("/reviews/:id", wrap(async (req, res) => {
    const review = await Review.findOne({ _id: param(req.params.id), customer: req.customerId, status: "pending" });
    if (!review) throw new HttpError(404, "Not found.");
    if (req.body?.body) review.body = String(req.body.body);
    if (req.body?.rating) review.rating = Number(req.body.rating);
    await review.save();
    res.json({ ok: true, data: review });
  }));
  return router;
}

function addressFields(body: Record<string, string>) {
  return addressInput(body);
}

async function saveAddress(customerId: string, body: Record<string, string>) {
  const fields = addressFields(body);
  const count = await Address.countDocuments({ customer: customerId });
  if (body.isDefault || count === 0) await Address.updateMany({ customer: customerId }, { $set: { isDefault: false } });
  return Address.create({ ...fields, customer: customerId, isDefault: Boolean(body.isDefault) || count === 0 });
}

export function cartRouter() {
  const router = createRouter();
  router.use((req, _res, next) => {
    customerId(req).then((actor) => {
      req.customerId = actor.id;
      next();
    }).catch(next);
  });
  router.get("/", wrap(async (req, res) => res.json({ ok: true, data: await presentCart(req.customerId!) })));
  router.post("/items", wrap(async (req, res) => {
    const productId = req.body?.productId || (await Product.findOne({ slug: req.body?.slug }))?._id;
    if (!productId) throw new HttpError(404, "Not found.");
    res.json({ ok: true, data: await addCartItem(req.customerId!, String(productId), Number(req.body?.quantity ?? 1), req.body?.variantId) });
  }));
  router.patch("/items/:id", wrap(async (req, res) => {
    res.json({ ok: true, data: await updateCartItem(req.customerId!, param(req.params.id), Number(req.body?.quantity)) });
  }));
  router.delete("/items/:id", wrap(async (req, res) => {
    res.json({ ok: true, data: await removeCartItem(req.customerId!, param(req.params.id)) });
  }));
  router.delete("/", wrap(async (req, res) => {
    const { Cart } = await import("../models/commerce");
    await Cart.updateOne({ customer: req.customerId }, { $set: { items: [], couponCode: "" } });
    res.json({ ok: true, data: await presentCart(req.customerId!) });
  }));
  return router;
}

export function checkoutRouter() {
  const router = createRouter();
  router.use((req, _res, next) => {
    customerId(req).then((actor) => {
      req.customerId = actor.id;
      next();
    }).catch(next);
  });
  router.post("/preview", wrap(async (req, res) => {
    res.json({ ok: true, data: await checkoutPreview(req.customerId!, req.body?.addressId, req.body?.paymentMethod) });
  }));
  router.post("/orders", wrap(async (req, res) => {
    const result = await placeOrder(req.customerId!, req.body);
    res.status(201).json({ ok: true, data: result });
  }));
  return router;
}

export function couponRouter() {
  const router = createRouter();
  router.use((req, _res, next) => {
    customerId(req).then((actor) => {
      req.customerId = actor.id;
      next();
    }).catch(next);
  });
  router.post("/validate", wrap(async (req, res) => {
    res.json({ ok: true, data: await applyCoupon(req.customerId!, String(req.body?.code ?? "")) });
  }));
  router.delete("/current", wrap(async (req, res) => {
    res.json({ ok: true, data: await clearCoupon(req.customerId!) });
  }));
  return router;
}

export function reviewRouter() {
  const router = createRouter();
  router.get("/featured", wrap(async (_req, res) => {
    res.json({ ok: true, data: await featuredReviews() });
  }));
  router.post("/", upload.array("media", 4), wrap(async (req, res) => {
    const actor = await customerId(req);
    const review = reviewSubmission(req.body ?? {});
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (review.format === "text" && files.length) throw new HttpError(400, "A written review does not use a file.");
    if (review.format === "image" && (!files.length || files.some((file) => !file.mimetype.startsWith("image/")))) {
      throw new HttpError(400, "Add a JPEG, PNG, or WebP photo.");
    }
    if (review.format === "video" && (files.length !== 1 || files[0]?.mimetype !== "video/mp4")) {
      throw new HttpError(400, "Add one MP4 video.");
    }
    const media = [];
    for (const file of files) {
      if (!allowedUploads.has(file.mimetype)) throw new HttpError(400, "Upload a JPEG, PNG, WebP, or MP4 file.");
      const name = safeUploadName(file.originalname);
      const directory = path.join(process.cwd(), "public", "uploads");
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, name), file.buffer);
      media.push({ url: `/uploads/${name}`, kind: file.mimetype.startsWith("video/") ? "video" as const : "image" as const });
    }
    res.status(201).json({ ok: true, data: await submitReview(actor.id, String(req.body?.productId ?? ""), String(req.body?.orderId ?? ""), { ...review, media }) });
  }));
  return router;
}

export function paymentRouter() {
  const router = createRouter();
  router.post("/verify", wrap(async (req, res) => {
    const actor = await customerId(req);
    const order = await Order.findOne({ _id: req.body?.orderId, customer: actor.id });
    if (!order) throw new HttpError(404, "Not found.");
    const valid = verifyRazorpaySignature(String(req.body?.razorpayOrderId ?? ""), String(req.body?.razorpayPaymentId ?? ""), String(req.body?.razorpaySignature ?? ""));
    if (!valid) throw new HttpError(400, "The payment could not be verified.");
    const paid = await markOrderPaid(String(order._id), String(req.body.razorpayPaymentId), String(req.body.razorpayOrderId));
    res.json({ ok: true, data: paid });
  }));
  return router;
}

export function adminRouter() {
  const router = createRouter();
  router.post("/login", wrap(async (req, res) => {
    const email = String(req.body?.email ?? "").toLowerCase();
    const admin = await AdminUser.findOne({ email }).populate("role");
    if (!admin || !(await checkPassword(String(req.body?.password ?? ""), admin.passwordHash))) {
      throw new HttpError(401, "The email or password is incorrect.");
    }
    if (admin.status !== "active") throw new HttpError(403, "This account is not active.");
    admin.lastLoginAt = new Date();
    await admin.save();
    await issueSession("admin", String(admin._id), res);
    res.json({ ok: true, data: { id: admin._id, name: admin.name, email: admin.email, permissions: (admin.role as { permissions?: string[] })?.permissions ?? [] } });
  }));
  router.post("/refresh", wrap(async (req, res) => {
    await rotateRefresh(req.cookies?.[cookieNames("admin").refresh], "admin", res);
    res.json({ ok: true, data: { refreshed: true } });
  }));
  router.post("/logout", wrap(async (req, res) => {
    try {
      await revokeSession(readAccess(req.cookies?.[cookieNames("admin").access], "admin").sid);
    } catch {
      // The cookie is cleared either way.
    }
    clearSessionCookies("admin", res);
    res.json({ ok: true, data: { loggedOut: true } });
  }));
  router.get("/me", wrap(async (req, res) => {
    const actor = await adminActor(req);
    res.json({ ok: true, data: { id: actor.admin._id, name: actor.admin.name, email: actor.admin.email, permissions: actor.permissions } });
  }));
  router.get("/dashboard", wrap(async (req, res) => {
    await adminActor(req, "dashboard.view");
    const to = req.query.to ? new Date(String(req.query.to)) : new Date();
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
    res.json({ ok: true, data: await dashboardSummary(from, to) });
  }));
  router.post("/media", upload.single("file"), wrap(async (req, res) => {
    const actor = await adminActor(req);
    const allowed = actor.permissions.includes("products.manage") || actor.permissions.includes("reviews.moderate");
    if (!allowed) throw new HttpError(403, "You do not have permission for this action.");
    const file = req.file;
    const image = Boolean(file && ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype));
    const video = Boolean(file && file.mimetype === "video/mp4");
    if (!file || (!image && !video)) throw new HttpError(400, "Upload a JPEG, PNG, WebP image, or an MP4 video.");
    const name = safeUploadName(file.originalname);
    const directory = path.join(process.cwd(), "public", "uploads");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, name), file.buffer);
    res.status(201).json({ ok: true, data: { url: `/uploads/${name}`, kind: video ? "video" : "image" } });
  }));
  router.get("/banners", wrap(async (req, res) => {
    await adminActor(req, "cms.manage");
    res.json({ ok: true, data: await Banner.find().sort({ displayOrder: 1, createdAt: -1 }) });
  }));
  router.post("/banners", wrap(async (req, res) => {
    const actor = await adminActor(req, "cms.manage");
    const banner = await Banner.create(req.body);
    await recordAudit(actor.id, "banner.create", "banner", String(banner._id));
    res.status(201).json({ ok: true, data: banner });
  }));
  router.patch("/banners/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "cms.manage");
    const banner = await Banner.findByIdAndUpdate(param(req.params.id), req.body, { new: true });
    if (!banner) throw new HttpError(404, "Not found.");
    await recordAudit(actor.id, "banner.update", "banner", String(banner._id));
    res.json({ ok: true, data: banner });
  }));
  router.get("/products", wrap(async (req, res) => {
    await adminActor(req, "products.manage");
    const products = await Product.find().sort({ createdAt: -1 }).limit(200).populate("division").populate("categories");
    res.json({ ok: true, data: products.map((product) => presentProduct(product, true)) });
  }));
  router.post("/products", wrap(async (req, res) => {
    const actor = await adminActor(req, "products.manage");
    const categoryId = Array.isArray(req.body?.categories) ? String(req.body.categories[0] ?? "") : "";
    const category = categoryId ? await Category.findById(categoryId) : null;
    if (categoryId && !category) throw new HttpError(400, "Choose a category.");
    if (category && req.body?.division && String(category.division) !== String(req.body.division)) {
      throw new HttpError(400, "That category belongs to a different division.");
    }
    const product = await Product.create({ ...req.body, categories: category ? [category._id] : [], status: req.body?.status ?? "draft" });
    await recordAudit(actor.id, "product.create", "product", String(product._id));
    res.status(201).json({ ok: true, data: product });
  }));
  router.patch("/products/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "products.manage");
    if (Array.isArray(req.body?.categories)) {
      const category = req.body.categories[0] ? await Category.findById(req.body.categories[0]) : null;
      if (!category) throw new HttpError(400, "Choose a category.");
      const current = await Product.findById(param(req.params.id));
      if (current?.division && String(category.division) !== String(current.division)) {
        throw new HttpError(400, "That category belongs to a different division.");
      }
      req.body.categories = [category._id];
    }
    const product = await Product.findByIdAndUpdate(param(req.params.id), req.body, { new: true });
    if (!product) throw new HttpError(404, "Not found.");
    await recordAudit(actor.id, "product.update", "product", String(product._id));
    res.json({ ok: true, data: presentProduct(product, true) });
  }));
  router.delete("/products/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "products.manage");
    const product = await Product.findByIdAndDelete(param(req.params.id));
    if (!product) throw new HttpError(404, "Not found.");
    await Cart.updateMany({ "items.product": product._id }, { $pull: { items: { product: product._id } } });
    await Wishlist.updateMany({ "items.product": product._id }, { $pull: { items: { product: product._id } } });
    await recordAudit(actor.id, "product.delete", "product", String(product._id));
    res.json({ ok: true, data: { deleted: true } });
  }));
  router.get("/categories", wrap(async (req, res) => {
    await adminActor(req, "categories.manage");
    res.json({ ok: true, data: await Category.find().sort({ displayOrder: 1 }).populate("division") });
  }));
  router.post("/categories", wrap(async (req, res) => {
    const actor = await adminActor(req, "categories.manage");
    const name = String(req.body?.name ?? "").trim();
    const slug = String(req.body?.slug ?? "").trim().toLowerCase();
    const division = String(req.body?.division ?? "");
    if (!name || !slug || !division) throw new HttpError(400, "Name, slug, and division are required.");
    if (!(await Division.exists({ _id: division }))) throw new HttpError(400, "Choose a division for this category.");
    if (await Category.exists({ slug })) throw new HttpError(400, "A category with this slug already exists.");
    const category = await Category.create({
      name,
      slug,
      division,
      description: String(req.body?.description ?? "").trim(),
      seoTitle: String(req.body?.seoTitle ?? "").trim(),
      seoDescription: String(req.body?.seoDescription ?? "").trim(),
      displayOrder: Number(req.body?.displayOrder) || 0,
      active: req.body?.active !== false,
      origin: "admin",
    });
    await recordAudit(actor.id, "category.create", "category", String(category._id));
    res.status(201).json({ ok: true, data: category });
  }));
  router.patch("/categories/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "categories.manage");
    const category = await Category.findByIdAndUpdate(param(req.params.id), req.body, { new: true });
    if (!category) throw new HttpError(404, "Not found.");
    await recordAudit(actor.id, "category.update", "category", String(category._id));
    res.json({ ok: true, data: category });
  }));
  router.delete("/categories/:id", wrap(async (req, res) => {
    await adminActor(req, "categories.manage");
    const count = await Product.countDocuments({ categories: param(req.params.id), status: { $ne: "archived" } });
    if (count > 0) throw new HttpError(400, "Reassign the products in this category before deleting it.");
    await Category.deleteOne({ _id: param(req.params.id) });
    res.json({ ok: true, data: { deleted: true } });
  }));
  router.get("/divisions", wrap(async (req, res) => {
    await adminActor(req, "divisions.manage");
    res.json({ ok: true, data: await Division.find().sort({ displayOrder: 1 }) });
  }));
  router.patch("/divisions/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "divisions.manage");
    const division = await Division.findByIdAndUpdate(param(req.params.id), req.body, { new: true });
    await recordAudit(actor.id, "division.update", "division", param(req.params.id));
    res.json({ ok: true, data: division });
  }));
  router.get("/orders", wrap(async (req, res) => {
    await adminActor(req, "orders.view");
    const filter: Record<string, unknown> = {};
    if (req.query.status) filter.fulfillmentStatus = req.query.status;
    if (req.query.payment) filter.paymentMethod = req.query.payment;
    if (req.query.q) filter.orderNumber = new RegExp(String(req.query.q), "i");
    res.json({ ok: true, data: await Order.find(filter).sort({ createdAt: -1 }).limit(200).populate("customer", "fullName phone email") });
  }));
  router.get("/orders/:id", wrap(async (req, res) => {
    await adminActor(req, "orders.view");
    const order = await Order.findById(param(req.params.id)).populate("customer", "fullName phone email");
    if (!order) throw new HttpError(404, "Not found.");
    const shipment = await Shipment.findOne({ order: order._id });
    res.json({ ok: true, data: { order, shipment } });
  }));
  router.post("/orders/:id/status", wrap(async (req, res) => {
    const actor = await adminActor(req, "orders.update");
    const next = String(req.body?.status ?? "") as OrderStatus;
    if (!ORDER_STATUSES.includes(next)) throw new HttpError(400, "Choose a status.");
    const remarks = String(req.body?.remarks ?? "").trim();
    if (remarks.length > 300) throw new HttpError(400, "Remarks must be 300 characters or fewer.");
    const needsCourier = ["dispatched", "shipped", "out_for_delivery"].includes(next);
    const shipmentBody = req.body?.shipment ?? {};
    const courierName = String(shipmentBody.courierName ?? "").trim();
    if (needsCourier && courierName.length < 2) throw new HttpError(400, "Enter the courier name.");
    if (courierName.length > 80) throw new HttpError(400, "The courier name must be 80 characters or fewer.");
    const trackingNumber = String(shipmentBody.trackingNumber ?? "").trim();
    if (trackingNumber.length > 40) throw new HttpError(400, "The tracking number must be 40 characters or fewer.");
    const shipment = courierName
      ? { courierName, trackingNumber, trackingUrl: String(shipmentBody.trackingUrl ?? "").trim(), courierWebsite: "" }
      : undefined;
    const order = await transitionOrder(param(req.params.id), next, actor.admin.email, remarks, shipment);
    await recordAudit(actor.id, "order.status", "order", param(req.params.id));
    res.json({ ok: true, data: order });
  }));
  router.get("/customers", wrap(async (req, res) => {
    await adminActor(req, "customers.view");
    const customers = await Customer.find().sort({ createdAt: -1 }).limit(200);
    const rows = [];
    for (const customer of customers) {
      const orders = await Order.find({ customer: customer._id, fulfillmentStatus: { $ne: "cancelled" } });
      rows.push({
        id: customer._id,
        fullName: customer.fullName,
        phone: customer.phone,
        email: customer.email,
        status: customer.status,
        createdAt: customer.createdAt,
        orders: orders.length,
        spending: orders.reduce((sum, order) => sum + order.total, 0),
        lastOrderAt: orders[0]?.createdAt ?? null,
        notes: customer.notes,
      });
    }
    res.json({ ok: true, data: rows });
  }));
  router.get("/customers/:id", wrap(async (req, res) => {
    await adminActor(req, "customers.view");
    const customer = await Customer.findById(param(req.params.id));
    if (!customer) throw new HttpError(404, "Not found.");
    res.json({
      ok: true,
      data: {
        customer: presentCustomer(customer),
        addresses: await Address.find({ customer: customer._id }),
        orders: await Order.find({ customer: customer._id }).sort({ createdAt: -1 }),
        reviews: await Review.find({ customer: customer._id }),
        inquiries: await Inquiry.find({ phone: customer.phone }).sort({ createdAt: -1 }),
      },
    });
  }));
  router.patch("/customers/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "customers.update");
    const customer = await Customer.findById(param(req.params.id));
    if (!customer) throw new HttpError(404, "Not found.");
    const update = customerAdminInput(req.body ?? {});
    customer.status = update.status;
    customer.notes = update.notes;
    await customer.save();
    await recordAudit(actor.id, "customer.update", "customer", String(customer._id));
    res.json({ ok: true, data: presentCustomer(customer) });
  }));
  router.get("/reviews", wrap(async (req, res) => {
    await adminActor(req, "reviews.moderate");
    res.json({ ok: true, data: await Review.find().sort({ createdAt: -1 }).limit(200).populate("product", "name").populate("customer", "fullName phone") });
  }));
  router.post("/reviews", wrap(async (req, res) => {
    const actor = await adminActor(req, "reviews.moderate");
    const review = await Review.create(reviewAdminInput(req.body ?? {}));
    await recordAudit(actor.id, "review.create", "review", String(review._id));
    res.status(201).json({ ok: true, data: review });
  }));
  router.patch("/reviews/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "reviews.moderate");
    const current = await Review.findById(param(req.params.id));
    if (!current) throw new HttpError(404, "Not found.");
    const next = reviewAdminInput({ ...req.body, product: req.body?.product || current.product });
    current.set(next);
    await current.save();
    await recordAudit(actor.id, "review.update", "review", String(current._id));
    res.json({ ok: true, data: current });
  }));
  router.delete("/reviews/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "reviews.moderate");
    const review = await Review.findByIdAndDelete(param(req.params.id));
    if (!review) throw new HttpError(404, "Not found.");
    await recordAudit(actor.id, "review.delete", "review", param(req.params.id));
    res.json({ ok: true, data: { deleted: true } });
  }));
  router.get("/inquiries", wrap(async (req, res) => {
    await adminActor(req, "inquiries.manage");
    const filter: Record<string, unknown> = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.inquiryType = req.query.type;
    res.json({ ok: true, data: await Inquiry.find(filter).sort({ createdAt: -1 }).limit(200) });
  }));
  router.patch("/inquiries/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "inquiries.manage");
    const inquiry = await Inquiry.findByIdAndUpdate(param(req.params.id), inquiryAdminInput(req.body ?? {}), { new: true });
    await recordAudit(actor.id, "inquiry.update", "inquiry", param(req.params.id));
    res.json({ ok: true, data: inquiry });
  }));
  router.get("/coupons", wrap(async (req, res) => {
    await adminActor(req, "coupons.manage");
    res.json({ ok: true, data: await Coupon.find().sort({ createdAt: -1 }) });
  }));
  router.post("/coupons", wrap(async (req, res) => {
    const actor = await adminActor(req, "coupons.manage");
    const coupon = await Coupon.create(couponInput(req.body ?? {})).catch((error: { code?: number }) => {
      if (error?.code === 11000) throw new HttpError(409, "That coupon code is already in use.");
      throw error;
    });
    await copyCouponRules(coupon);
    await recordAudit(actor.id, "coupon.create", "coupon", String(coupon._id));
    res.status(201).json({ ok: true, data: coupon });
  }));
  router.patch("/coupons/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "coupons.manage");
    const coupon = await Coupon.findByIdAndUpdate(param(req.params.id), couponInput(req.body ?? {}), { new: true, runValidators: true });
    if (coupon) await copyCouponRules(coupon);
    await recordAudit(actor.id, "coupon.update", "coupon", param(req.params.id));
    res.json({ ok: true, data: coupon });
  }));
  router.get("/offers", wrap(async (req, res) => {
    await adminActor(req, "offers.manage");
    res.json({ ok: true, data: { offers: await Offer.find().sort({ priority: -1 }).populate("coupon", "code"), announcements: await Announcement.find().sort({ displayOrder: 1 }) } });
  }));
  router.post("/offers", wrap(async (req, res) => {
    const actor = await adminActor(req, "offers.manage");
    const offer = await Offer.create(await offerDocument(req.body ?? {})).catch((error: { code?: number }) => {
      if (error?.code === 11000) throw new HttpError(409, "That page address is already in use.");
      throw error;
    });
    await recordAudit(actor.id, "offer.create", "offer", String(offer._id));
    res.status(201).json({ ok: true, data: offer });
  }));
  router.patch("/offers/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "offers.manage");
    const offer = await Offer.findByIdAndUpdate(param(req.params.id), await offerDocument(req.body ?? {}), { new: true });
    if (!offer) throw new HttpError(404, "Not found.");
    await recordAudit(actor.id, "offer.update", "offer", String(offer._id));
    res.json({ ok: true, data: offer });
  }));
  router.post("/announcements", wrap(async (req, res) => {
    const actor = await adminActor(req, "offers.manage");
    const announcement = await Announcement.create(announcementInput(req.body ?? {}));
    await recordAudit(actor.id, "announcement.create", "announcement", String(announcement._id));
    res.status(201).json({ ok: true, data: announcement });
  }));
  router.patch("/announcements/:id", wrap(async (req, res) => {
    await adminActor(req, "offers.manage");
    res.json({ ok: true, data: await Announcement.findByIdAndUpdate(param(req.params.id), announcementInput(req.body ?? {}), { new: true }) });
  }));
  router.post("/inventory/:productId", wrap(async (req, res) => {
    const actor = await adminActor(req, "inventory.manage");
    const change = inventoryInput(req.body ?? {});
    const product = await adjustInventory(param(req.params.productId), change.quantity, change.reason, actor.id, req.body?.variantId);
    await recordAudit(actor.id, "inventory.adjust", "product", param(req.params.productId));
    res.json({ ok: true, data: product });
  }));
  router.get("/settings", wrap(async (req, res) => {
    await adminActor(req, "settings.manage");
    res.json({ ok: true, data: await Setting.find() });
  }));
  router.put("/settings/:key", wrap(async (req, res) => {
    const actor = await adminActor(req, "settings.manage");
    const key = param(req.params.key);
    const raw = (req.body?.value ?? req.body) as Record<string, unknown>;
    const value = key === "shipping" ? shippingSettingsInput(raw) : key === "cod" ? codSettingsInput(raw) : key === "company" ? companySettingsInput(raw) : raw;
    if (key !== "shipping" && key !== "cod" && key !== "company") throw new HttpError(400, "That setting is not available.");
    const setting = await Setting.findOneAndUpdate({ key }, { value }, { upsert: true, new: true });
    await recordAudit(actor.id, "settings.update", "setting", param(req.params.key));
    res.json({ ok: true, data: setting });
  }));
  router.get("/content", wrap(async (req, res) => {
    await adminActor(req, "cms.manage");
    res.json({ ok: true, data: await WebsiteContent.find().sort({ key: 1 }) });
  }));
  router.put("/content/:key", wrap(async (req, res) => {
    const actor = await adminActor(req, "cms.manage");
    const key = param(req.params.key);
    const page = ["about", "quality", "contact"].includes(key) ? pageContentInput(key, req.body?.body ?? req.body ?? {}) : null;
    const content = await WebsiteContent.findOneAndUpdate({ key }, page ?? { title: req.body?.title ?? "", body: req.body?.body ?? {}, status: req.body?.status ?? "draft" }, { upsert: true, new: true });
    await recordAudit(actor.id, "cms.update", "content", param(req.params.key));
    res.json({ ok: true, data: content });
  }));
  router.get("/faqs", wrap(async (req, res) => {
    await adminActor(req, "cms.manage");
    res.json({ ok: true, data: await Faq.find().sort({ displayOrder: 1 }) });
  }));
  router.post("/faqs", wrap(async (req, res) => {
    const actor = await adminActor(req, "cms.manage");
    const faq = await Faq.create(faqInput(req.body ?? {}));
    await recordAudit(actor.id, "faq.create", "faq", String(faq._id));
    res.status(201).json({ ok: true, data: faq });
  }));
  router.patch("/faqs/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "cms.manage");
    const faq = await Faq.findByIdAndUpdate(param(req.params.id), faqInput(req.body ?? {}), { new: true });
    if (!faq) throw new HttpError(404, "Not found.");
    await recordAudit(actor.id, "faq.update", "faq", String(faq._id));
    res.json({ ok: true, data: faq });
  }));
  router.get("/roles", wrap(async (req, res) => {
    await adminActor(req, "staff.manage");
    const staff = await AdminUser.find().populate("role", "name slug");
    res.json({
      ok: true,
      data: {
        roles: await Role.find(),
        permissions: PERMISSIONS,
        staff: staff.map((person) => ({ id: person._id, name: person.name, email: person.email, status: person.status, role: person.role })),
      },
    });
  }));
  router.post("/staff", wrap(async (req, res) => {
    const actor = await adminActor(req, "staff.manage");
    const input = staffInput(req.body ?? {}, true);
    const role = await Role.findOne({ slug: input.role });
    if (!role) throw new HttpError(400, "Choose a role that already exists.");
    const existing = await AdminUser.findOne({ email: input.email });
    if (existing) throw new HttpError(409, "That email is already used.");
    const person = await AdminUser.create({ name: input.name, email: input.email, passwordHash: await hashPassword(input.password), role: role._id, status: input.status });
    await recordAudit(actor.id, "staff.create", "admin", String(person._id));
    res.status(201).json({ ok: true, data: { id: person._id, name: person.name, email: person.email, status: person.status } });
  }));
  router.patch("/staff/:id", wrap(async (req, res) => {
    const actor = await adminActor(req, "staff.manage");
    const person = await AdminUser.findById(param(req.params.id));
    if (!person) throw new HttpError(404, "Not found.");
    const input = staffInput({ ...req.body, email: req.body?.email ?? person.email, name: req.body?.name ?? person.name }, false);
    if (String(person._id) === actor.id && input.status === "inactive") throw new HttpError(400, "You cannot deactivate your own account.");
    const role = await Role.findOne({ slug: input.role });
    if (!role) throw new HttpError(400, "Choose a role that already exists.");
    person.name = input.name;
    person.status = input.status;
    person.role = role._id;
    if (input.password) person.passwordHash = await hashPassword(input.password);
    await person.save();
    await recordAudit(actor.id, "staff.update", "admin", String(person._id));
    res.json({ ok: true, data: { id: person._id, name: person.name, email: person.email, status: person.status } });
  }));
  return router;
}

async function offerDocument(body: Record<string, unknown>) {
  const input = offerInput(body);
  if (!input.coupon) return { ...input, coupon: null };
  const coupon = await Coupon.findOne({ code: String(input.coupon).toUpperCase() });
  if (!coupon) throw new HttpError(400, "That coupon code does not exist.");
  coupon.products = input.products;
  coupon.divisions = input.divisions;
  coupon.minimumCartValue = input.minimumCartValue;
  coupon.minimumQuantity = input.minimumQuantity;
  coupon.paymentMethods = input.paymentMethods;
  coupon.postalCodes = input.postalCodes;
  coupon.firstOrderOnly = input.firstOrderOnly;
  await coupon.save();
  return { ...input, coupon: coupon._id };
}

async function copyCouponRules(coupon: { _id: unknown; products?: unknown; divisions?: unknown; minimumCartValue?: number; minimumQuantity?: number; paymentMethods?: string[]; postalCodes?: string[]; firstOrderOnly?: boolean }) {
  await Offer.updateMany({ coupon: coupon._id }, {
    $set: {
      products: coupon.products ?? [],
      divisions: coupon.divisions ?? [],
      minimumCartValue: coupon.minimumCartValue ?? 0,
      minimumQuantity: coupon.minimumQuantity ?? 0,
      paymentMethods: coupon.paymentMethods ?? [],
      postalCodes: coupon.postalCodes ?? [],
      firstOrderOnly: Boolean(coupon.firstOrderOnly),
    },
  });
}

export type Mounted = Router;
