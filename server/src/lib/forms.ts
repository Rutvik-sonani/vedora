import { HttpError } from "./security";

const COUPON_TYPES = ["percentage", "fixed", "free_shipping"] as const;
const OFFER_TYPES = ["percentage", "flat", "buy_more_save_more", "bundle", "division", "free_shipping", "first_purchase", "seasonal", "limited_time"] as const;
const OFFER_STATUSES = ["draft", "scheduled", "published", "archived"] as const;
const REVIEW_STATUSES = ["pending", "approved", "rejected", "hidden"] as const;
const REVIEW_FORMATS = ["text", "image", "video"] as const;
const INQUIRY_STATUSES = ["new", "contacted", "in_discussion", "quotation_sent", "converted", "closed", "not_interested"] as const;
const CUSTOMER_STATUSES = ["active", "inactive"] as const;

function requiredText(value: unknown, label: string, min: number, max: number) {
  const next = String(value ?? "").trim();
  if (next.length < min) throw new HttpError(400, `Enter ${label}.`);
  if (next.length > max) throw new HttpError(400, `${label} must be ${max} characters or fewer.`);
  return next;
}

function optionalText(value: unknown, max: number) {
  const next = String(value ?? "").trim();
  if (next.length > max) throw new HttpError(400, `Use ${max} characters or fewer.`);
  return next;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], message: string) {
  const next = String(value ?? "").trim() as T;
  if (!allowed.includes(next)) throw new HttpError(400, message);
  return next;
}

function numberValue(value: unknown, message: string) {
  if (value === "" || value == null) throw new HttpError(400, message);
  const next = Number(value);
  if (!Number.isFinite(next)) throw new HttpError(400, message);
  return next;
}

function nonNegative(value: unknown, message: string) {
  const next = numberValue(value, message);
  if (next < 0) throw new HttpError(400, message);
  return Math.round(next * 100) / 100;
}

function optionalNonNegative(value: unknown, message: string) {
  if (value === "" || value == null) return null;
  return nonNegative(value, message);
}

function wholeNumber(value: unknown, minimum: number, message: string) {
  const next = numberValue(value, message);
  if (!Number.isInteger(next) || next < minimum) throw new HttpError(400, message);
  return next;
}

function optionalWhole(value: unknown, minimum: number, message: string) {
  if (value === "" || value == null) return null;
  return wholeNumber(value, minimum, message);
}

export function dateOrNull(value: unknown, label: string) {
  if (value === "" || value == null) return null;
  const next = new Date(String(value));
  if (Number.isNaN(next.getTime())) throw new HttpError(400, `Enter a valid ${label}.`);
  return next;
}

function idList(value: unknown) {
  const source = Array.isArray(value) ? value : String(value ?? "").split(",");
  const ids = source.map((item) => String(item).trim()).filter(Boolean);
  if (ids.some((id) => !/^[a-f\d]{24}$/i.test(id))) throw new HttpError(400, "Choose products and divisions from the list.");
  return ids;
}

function paymentMethods(value: unknown) {
  const source = Array.isArray(value) ? value : String(value ?? "").split(",");
  const methods = [...new Set(source.map((item) => String(item).trim()).filter(Boolean))];
  if (methods.some((method) => method !== "cod" && method !== "online")) {
    throw new HttpError(400, "Choose cash on delivery, online payment, or leave payment open.");
  }
  return methods;
}

function postalCodes(value: unknown) {
  const source = Array.isArray(value) ? value : String(value ?? "").split(/[\s,]+/);
  const codes = [...new Set(source.map((item) => String(item).trim()).filter(Boolean))];
  if (codes.some((code) => !/^\d{6}$/.test(code))) throw new HttpError(400, "Enter 6-digit pincodes, separated by commas.");
  return codes;
}

function mediaUrl(value: unknown, label: string) {
  const next = optionalText(value, 500);
  if (!next) return "";
  if (next.startsWith("/uploads/") && !next.includes("..")) return next;
  return httpUrl(next, label);
}

function httpUrl(value: unknown, label: string) {
  const next = optionalText(value, 500);
  if (!next) return "";
  let url: URL;
  try {
    url = new URL(next);
  } catch {
    throw new HttpError(400, `Enter a valid ${label}.`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new HttpError(400, `Enter a valid ${label}.`);
  return url.toString();
}

export function couponInput(body: Record<string, unknown>) {
  const code = requiredText(body.code, "a coupon code", 3, 24).toUpperCase();
  if (!/^[A-Z0-9-]+$/.test(code)) throw new HttpError(400, "Use letters, numbers, and hyphens in the coupon code.");
  const discountType = oneOf(body.discountType, COUPON_TYPES, "Choose a discount type.");
  const discountValue = discountType === "free_shipping" ? 0 : nonNegative(body.discountValue, "Enter a discount value.");
  if (discountType === "percentage" && (discountValue <= 0 || discountValue > 100)) {
    throw new HttpError(400, "Enter a percentage from 1 to 100.");
  }
  if (discountType === "fixed" && discountValue <= 0) throw new HttpError(400, "Enter a discount amount greater than zero.");
  const startsAt = dateOrNull(body.startsAt, "start date");
  const endsAt = dateOrNull(body.endsAt, "end date");
  if (startsAt && endsAt && endsAt < startsAt) throw new HttpError(400, "The end date must be after the start date.");
  return {
    code,
    description: optionalText(body.description, 280),
    discountType,
    discountValue,
    maximumDiscount: optionalNonNegative(body.maximumDiscount, "Enter a maximum discount of zero or more."),
    minimumCartValue: nonNegative(body.minimumCartValue ?? 0, "Enter a minimum cart value of zero or more."),
    startsAt,
    endsAt,
    usageLimit: optionalWhole(body.usageLimit, 1, "Enter a usage limit of at least 1."),
    perCustomerLimit: wholeNumber(body.perCustomerLimit ?? 1, 1, "Enter a per-customer limit of at least 1."),
    products: idList(body.products),
    divisions: idList(body.divisions),
    minimumQuantity: body.minimumQuantity === "" || body.minimumQuantity == null ? 0 : wholeNumber(body.minimumQuantity, 0, "Enter a minimum quantity of zero or more."),
    paymentMethods: paymentMethods(body.paymentMethods),
    postalCodes: postalCodes(body.postalCodes),
    firstOrderOnly: Boolean(body.firstOrderOnly),
    active: Boolean(body.active),
  };
}

export function offerInput(body: Record<string, unknown>) {
  const title = requiredText(body.title, "an offer title", 3, 120);
  const slug = requiredText(body.slug, "a page address", 3, 80).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new HttpError(400, "Use lowercase letters, numbers, and hyphens in the page address.");
  const startsAt = dateOrNull(body.startsAt, "start date");
  const endsAt = dateOrNull(body.endsAt, "end date");
  if (startsAt && endsAt && endsAt < startsAt) throw new HttpError(400, "The end date must be after the start date.");
  const coupon = optionalText(body.coupon, 40);
  return {
    title,
    slug,
    description: optionalText(body.description, 600),
    terms: optionalText(body.terms, 800),
    offerType: oneOf(body.offerType, OFFER_TYPES, "Choose an offer type."),
    bannerUrl: mediaUrl(body.bannerUrl, "banner link"),
    coupon: coupon || null,
    products: idList(body.products),
    divisions: idList(body.divisions),
    minimumCartValue: nonNegative(body.minimumCartValue ?? 0, "Enter a minimum cart value of zero or more."),
    minimumQuantity: body.minimumQuantity === "" || body.minimumQuantity == null ? 0 : wholeNumber(body.minimumQuantity, 0, "Enter a minimum quantity of zero or more."),
    paymentMethods: paymentMethods(body.paymentMethods),
    postalCodes: postalCodes(body.postalCodes),
    firstOrderOnly: Boolean(body.firstOrderOnly),
    startsAt,
    endsAt,
    priority: wholeNumber(body.priority ?? 0, 0, "Enter a display order of zero or more."),
    status: oneOf(body.status, OFFER_STATUSES, "Choose a status."),
  };
}

export function announcementInput(body: Record<string, unknown>) {
  const startsAt = dateOrNull(body.startsAt, "start date");
  const endsAt = dateOrNull(body.endsAt, "end date");
  if (startsAt && endsAt && endsAt < startsAt) throw new HttpError(400, "The end date must be after the start date.");
  const href = optionalText(body.ctaHref, 300);
  if (href && !href.startsWith("/") && !/^https?:\/\//.test(href)) throw new HttpError(400, "The button link must start with / or http.");
  const backgroundColor = optionalText(body.backgroundColor, 7) || "#123B20";
  const textColor = optionalText(body.textColor, 7) || "#F8F4E9";
  if (!/^#[0-9A-Fa-f]{6}$/.test(backgroundColor) || !/^#[0-9A-Fa-f]{6}$/.test(textColor)) {
    throw new HttpError(400, "Enter colours as six-digit hex values.");
  }
  return {
    message: requiredText(body.message, "an announcement", 3, 180),
    ctaLabel: optionalText(body.ctaLabel, 40),
    ctaHref: href,
    backgroundColor,
    textColor,
    display: oneOf(body.display || "static", ["static", "scroll"], "Choose how the announcement appears."),
    displayOrder: wholeNumber(body.displayOrder ?? 0, 0, "Enter a display order of zero or more."),
    startsAt,
    endsAt,
    active: Boolean(body.active),
  };
}

function reviewMedia(value: unknown, format: (typeof REVIEW_FORMATS)[number]) {
  const source = Array.isArray(value) ? value : [];
  const media = source.map((item) => {
    const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const url = String(row.url ?? "").trim();
    const kind = row.kind === "video" ? "video" : "image";
    if ((!url.startsWith("/uploads/") && !/^https?:\/\//.test(url)) || url.includes("..")) {
      throw new HttpError(400, "Choose an uploaded file.");
    }
    return { url, kind: kind as "image" | "video" };
  });
  if (format === "text") return [];
  if (format === "image") {
    const images = media.filter((item) => item.kind === "image");
    if (!images.length || images.length > 4) throw new HttpError(400, "Add between one and four photos.");
    return images;
  }
  const video = media.find((item) => item.kind === "video");
  if (!video) throw new HttpError(400, "Add one video.");
  return [video];
}

export function reviewAdminInput(body: Record<string, unknown>) {
  const product = String(body.product ?? "");
  if (!/^[a-f\d]{24}$/i.test(product)) throw new HttpError(400, "Choose a product.");
  const format = oneOf(body.format, REVIEW_FORMATS, "Choose text, a photo, or a video.");
  const rating = wholeNumber(body.rating, 1, "Choose a rating from 1 to 5.");
  if (rating > 5) throw new HttpError(400, "Choose a rating from 1 to 5.");
  const text = optionalText(body.body, 1500);
  if (format === "text" && text.length < 12) throw new HttpError(400, "Enter the review.");
  const city = optionalText(body.city, 60);
  return {
    product,
    authorName: requiredText(body.authorName, "a name", 2, 80),
    city,
    rating,
    title: optionalText(body.title, 80),
    body: text,
    media: reviewMedia(body.media, format),
    format,
    status: oneOf(body.status || "approved", REVIEW_STATUSES, "Choose a review status."),
    featured: Boolean(body.featured),
    verifiedPurchase: Boolean(body.verifiedPurchase),
    showName: true,
    showCity: Boolean(city),
    response: optionalText(body.response, 800),
  };
}

export function customerAdminInput(body: Record<string, unknown>) {
  return {
    status: oneOf(body.status, CUSTOMER_STATUSES, "Choose active or inactive."),
    notes: optionalText(body.notes, 1000),
  };
}

export function inquiryAdminInput(body: Record<string, unknown>) {
  return {
    status: oneOf(body.status, INQUIRY_STATUSES, "Choose an inquiry status."),
    internalNotes: optionalText(body.internalNotes, 1000),
    followUpOn: dateOrNull(body.followUpOn, "follow-up date"),
  };
}

export function faqInput(body: Record<string, unknown>) {
  return {
    question: requiredText(body.question, "a question", 8, 180),
    answer: requiredText(body.answer, "an answer", 8, 1200),
    displayOrder: wholeNumber(body.displayOrder ?? 0, 0, "Enter a display order of zero or more."),
    active: Boolean(body.active),
    scope: "site" as const,
  };
}

export function shippingSettingsInput(body: Record<string, unknown>) {
  const flat = nonNegative(body.flat ?? 0, "Enter a shipping amount of zero or more.");
  const freeAbove = optionalNonNegative(body.freeAbove, "Enter a free-shipping amount of zero or more.");
  return { flat, freeAbove };
}

export function codSettingsInput(body: Record<string, unknown>) {
  const minimum = nonNegative(body.minimum ?? 0, "Enter a minimum order amount of zero or more.");
  const maximum = optionalNonNegative(body.maximum, "Enter a maximum order amount of zero or more.");
  if (maximum != null && maximum < minimum) throw new HttpError(400, "The maximum must be at least the minimum.");
  const fee = nonNegative(body.fee ?? 0, "Enter a cash-on-delivery fee of zero or more.");
  const postalCodes = String(body.postalCodes ?? "")
    .split(",")
    .map((code) => code.trim())
    .filter(Boolean);
  if (postalCodes.some((code) => !/^\d{6}$/.test(code))) throw new HttpError(400, "PIN codes must be six digits, separated by commas.");
  return { enabled: body.enabled !== false && body.enabled !== "false", minimum, maximum, fee, postalCodes };
}

export function inventoryInput(body: Record<string, unknown>) {
  const quantity = numberValue(body.quantity, "Enter a quantity.");
  if (!Number.isInteger(quantity) || quantity === 0) throw new HttpError(400, "Enter a whole quantity other than zero.");
  return { quantity, reason: requiredText(body.reason, "a reason", 3, 160) };
}

export function reviewSubmission(body: Record<string, unknown>) {
  const format = oneOf(body.format || "text", REVIEW_FORMATS, "Choose text, a photo, or a video.");
  const rating = wholeNumber(body.rating, 1, "Choose a rating from 1 to 5.");
  if (rating > 5) throw new HttpError(400, "Choose a rating from 1 to 5.");
  const title = optionalText(body.title, 80);
  const bodyText = format === "text" ? requiredText(body.body, "your review", 12, 1500) : optionalText(body.body, 1500);
  const city = optionalText(body.city, 60);
  return {
    format,
    rating,
    title,
    body: bodyText,
    showName: body.showName === true || body.showName === "true",
    showCity: body.showCity === true || body.showCity === "true",
    city,
  };
}

export function profileInput(body: Record<string, unknown>) {
  if (body.phone) throw new HttpError(400, "Changing the phone number requires a new verification code.");
  const fullName = requiredText(body.fullName, "your name", 2, 80);
  if (!/^[\p{L}\s.'-]+$/u.test(fullName)) throw new HttpError(400, "Enter your name using letters.");
  const email = optionalText(body.email, 120).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  return { fullName, email };
}

export function addressInput(body: Record<string, string | undefined>) {
  const fullName = requiredText(body.fullName, "the full name", 2, 80);
  const phone = String(body.phone ?? "").replace(/[^\d]/g, "");
  if (phone.length < 10 || phone.length > 15) throw new HttpError(400, "Enter a phone number with 10 to 15 digits.");
  const line1 = requiredText(body.line1, "the address", 5, 160);
  const city = requiredText(body.city, "the city", 2, 60);
  const state = requiredText(body.state, "the state", 2, 60);
  const country = requiredText(body.country, "the country", 2, 60);
  const postalCode = requiredText(body.postalCode, "the PIN code", 4, 12);
  if (country.toLowerCase() === "india" && !/^\d{6}$/.test(postalCode)) throw new HttpError(400, "Enter a six-digit PIN code.");
  const addressType = ["home", "office", "other"].includes(String(body.addressType)) ? String(body.addressType) : "home";
  return {
    fullName,
    phone,
    line1,
    line2: optionalText(body.line2, 120),
    area: optionalText(body.area, 80),
    landmark: optionalText(body.landmark, 80),
    city,
    state,
    postalCode,
    country,
    addressType,
  };
}

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function companySettingsInput(body: Record<string, unknown>) {
  const gstin = optionalText(body.gstin, 15).toUpperCase();
  if (gstin && !GSTIN.test(gstin)) throw new HttpError(400, "Enter a 15-character GSTIN, or leave it empty.");
  return { gstin };
}

export function staffInput(body: Record<string, unknown>, creating: boolean) {
  const name = requiredText(body.name, "the staff name", 2, 80);
  const email = requiredText(body.email, "an email address", 6, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  const role = requiredText(body.role, "a role", 2, 40);
  const status = oneOf(body.status || "active", ["active", "inactive"] as const, "Choose active or inactive.");
  const password = String(body.password ?? "");
  if (creating && password.length < 8) throw new HttpError(400, "Enter a password of at least 8 characters.");
  if (!creating && password && password.length < 8) throw new HttpError(400, "Enter a password of at least 8 characters.");
  return { name, email, role, status, password };
}

export function pageContentInput(key: string, body: Record<string, unknown>) {
  const status = oneOf(body.status || "draft", ["draft", "published"] as const, "Choose draft or published.");
  if (key === "about") {
    const title = requiredText(body.title, "a heading", 3, 120);
    const paragraphs = String(body.paragraphs ?? "").split(/\n+/).map((line) => line.trim()).filter(Boolean);
    if (paragraphs.length < 1 || paragraphs.length > 8) throw new HttpError(400, "Enter 1 to 8 paragraphs, one per line.");
    if (paragraphs.some((line) => line.length < 20 || line.length > 800)) throw new HttpError(400, "Each paragraph must be 20 to 800 characters.");
    return {
      title,
      status,
      body: { title, paragraphs, vision: requiredText(body.vision, "the vision", 20, 500), mission: requiredText(body.mission, "the mission", 20, 500) },
    };
  }
  if (key === "quality") {
    const heading = requiredText(body.heading, "a heading", 3, 120);
    const intro = requiredText(body.intro, "an introduction", 20, 800);
    const blocks = [1, 2, 3, 4].map((index) => ({
      title: requiredText(body[`block${index}Title`], `block ${index} title`, 3, 80),
      text: requiredText(body[`block${index}Text`], `block ${index} text`, 20, 500),
    }));
    return { title: heading, status, body: { heading, intro, blocks } };
  }
  if (key === "contact") {
    const intro = requiredText(body.intro, "the contact introduction", 20, 600);
    return { title: "Contact", status, body: { intro } };
  }
  throw new HttpError(400, "That page cannot be edited here.");
}
