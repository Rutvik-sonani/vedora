export const PERMISSIONS = [
  "dashboard.view",
  "products.manage",
  "categories.manage",
  "divisions.manage",
  "orders.view",
  "orders.update",
  "orders.refund",
  "customers.view",
  "customers.update",
  "reviews.moderate",
  "inquiries.manage",
  "coupons.manage",
  "offers.manage",
  "inventory.manage",
  "banners.manage",
  "cms.manage",
  "shipping.manage",
  "payments.manage",
  "reports.view",
  "notifications.view",
  "staff.manage",
  "settings.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL = PERMISSIONS;

export const ROLE_PRESETS: Record<string, readonly Permission[]> = {
  "super-admin": ALL,
  admin: ALL.filter((permission) => permission !== "staff.manage"),
  "product-manager": ["dashboard.view", "products.manage", "categories.manage", "divisions.manage"],
  "order-manager": ["dashboard.view", "orders.view", "orders.update", "shipping.manage", "customers.view"],
  "customer-support": ["dashboard.view", "customers.view", "inquiries.manage", "reviews.moderate", "orders.view"],
  "marketing-manager": ["dashboard.view", "offers.manage", "coupons.manage", "banners.manage", "cms.manage"],
  "inventory-manager": ["dashboard.view", "inventory.manage", "products.manage"],
};
