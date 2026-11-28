import assert from "node:assert/strict";
import test from "node:test";
import { loadApplicationFromEnv } from "./application-config";
import { canTransitionOrder } from "./order-lifecycle";

test("the site always includes the store and the admin", () => {
  const config = loadApplicationFromEnv({});

  assert.equal(config.adminEnabled, true);
  assert.equal(config.features.ecommerceEnabled, true);
  assert.equal(config.features.cartEnabled, true);
  assert.equal(config.features.checkoutEnabled, true);
  assert.equal(config.features.customerAuthenticationEnabled, true);
  assert.equal(config.features.onlinePaymentsEnabled, false);
});

test("a leftover version value does not turn the store off", () => {
  const config = loadApplicationFromEnv({ APP_VERSION: "1" });
  assert.equal(config.features.cartEnabled, true);
  assert.equal(config.adminEnabled, true);
});

test("online payments stay off until Razorpay is configured", () => {
  const flagged = loadApplicationFromEnv({ FEATURE_ONLINE_PAYMENTS: "true" });
  assert.equal(flagged.features.onlinePaymentsEnabled, false);

  const ready = loadApplicationFromEnv({
    FEATURE_ONLINE_PAYMENTS: "true",
    RAZORPAY_KEY_ID: "rzp_test_example",
    RAZORPAY_KEY_SECRET: "secret-example",
  });
  assert.equal(ready.features.onlinePaymentsEnabled, true);
});

test("order status changes follow the fulfillment lifecycle", () => {
  assert.equal(canTransitionOrder("pending", "confirmed"), true);
  assert.equal(canTransitionOrder("pending", "delivered"), false);
  assert.equal(canTransitionOrder("delivered", "returned"), true);
  assert.equal(canTransitionOrder("cancelled", "confirmed"), false);
  assert.equal(canTransitionOrder("returned", "refunded"), true);
  assert.equal(canTransitionOrder("processing", "cancelled"), true);
  assert.equal(canTransitionOrder("packed", "cancelled"), false);
  assert.equal(canTransitionOrder("dispatched", "cancelled"), false);
});
