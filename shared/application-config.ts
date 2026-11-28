/**
 * One VEDORA application: the corporate website and the store together.
 * Online payment is included only when Razorpay is actually configured.
 */

export const FEATURE_KEYS = [
  "ecommerceEnabled",
  "customerAuthenticationEnabled",
  "cartEnabled",
  "checkoutEnabled",
  "couponsEnabled",
  "offersEnabled",
  "reviewsEnabled",
  "onlinePaymentsEnabled",
  "codEnabled",
  "inventoryEnabled",
  "orderTrackingEnabled",
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

export type FeatureFlags = Record<FeatureKey, boolean>;

export type ApplicationConfig = {
  features: FeatureFlags;
  adminEnabled: true;
};

export type PublicApplicationConfig = {
  features: FeatureFlags;
};

export function onlinePaymentsConfigured(env: Record<string, string | undefined>) {
  return env.FEATURE_ONLINE_PAYMENTS === "true" && Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}

export function loadApplicationFromEnv(env: Record<string, string | undefined>): ApplicationConfig {
  return {
    adminEnabled: true,
    features: {
      ecommerceEnabled: true,
      customerAuthenticationEnabled: true,
      cartEnabled: true,
      checkoutEnabled: true,
      couponsEnabled: true,
      offersEnabled: true,
      reviewsEnabled: true,
      onlinePaymentsEnabled: onlinePaymentsConfigured(env),
      codEnabled: true,
      inventoryEnabled: true,
      orderTrackingEnabled: true,
    },
  };
}

export function loadWebsiteApplicationConfig(env: Record<string, string | undefined>): ApplicationConfig {
  return loadApplicationFromEnv(env);
}

export function toPublicApplicationConfig(config: ApplicationConfig): PublicApplicationConfig {
  return { features: config.features };
}
