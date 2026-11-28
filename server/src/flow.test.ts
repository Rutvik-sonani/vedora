import "dotenv/config";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { loadApplicationFromEnv } from "../../shared/application-config";
import { createApp } from "./app";
import { connectDatabase } from "./db";
import { Division, Product } from "./models/catalog";
import { Customer, Order } from "./models/commerce";

process.env.NODE_ENV = "test";
process.env.OTP_DEBUG = "true";
process.env.JWT_SECRET ||= "test-secret-value-32chars-minimum";

function cookiesFrom(response: Response) {
  return (response.headers.getSetCookie?.() ?? []).map((cookie) => cookie.split(";")[0]).join("; ");
}

test("a customer can verify an OTP, place a COD order, and an admin can see it", async () => {
  if (!process.env.MONGODB_URI) return;
  await connectDatabase(process.env.MONGODB_URI);
  const division = await Division.findOne({ slug: "naturals" });
  assert.ok(division);
  const product = await Product.create({
    name: "Flow Test Powder",
    slug: `flow-test-${Date.now()}`,
    sku: `flow-${Date.now()}`,
    division: division._id,
    categories: [],
    price: 120,
    stockQuantity: 8,
    reservedQuantity: 0,
    status: "published",
    sellMode: "retail",
    availability: "in_stock",
  });
  const phone = "9000000099";
  const server = createApp(loadApplicationFromEnv({})).listen(0);
  await once(server, "listening");
  const port = (server.address() as AddressInfo).port;
  const base = `http://127.0.0.1:${port}`;
  try {
    const sent = await fetch(`${base}/api/v1/auth/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, countryCode: "91" }),
    });
    const sentBody = (await sent.json()) as { ok: boolean; data: { debugCode: string } };
    assert.equal(sent.ok, true);
    assert.match(sentBody.data.debugCode, /^\d{6}$/);

    const verified = await fetch(`${base}/api/v1/auth/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, countryCode: "91", code: sentBody.data.debugCode, fullName: "Flow Tester", email: "flow@example.com" }),
    });
    assert.equal(verified.status, 200);
    let cookie = cookiesFrom(verified);

    const address = await fetch(`${base}/api/v1/customer/addresses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        fullName: "Flow Tester",
        phone: "+919000000099",
        line1: "12 Test Lane",
        city: "Ahmedabad",
        state: "Gujarat",
        postalCode: "380001",
        country: "India",
        addressType: "home",
      }),
    });
    const addressBody = (await address.json()) as { data: { _id: string } };
    assert.equal(address.status, 201);

    const cart = await fetch(`${base}/api/v1/cart/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ productId: String(product._id), quantity: 2 }),
    });
    assert.equal(cart.status, 200);

    const order = await fetch(`${base}/api/v1/checkout/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ addressId: addressBody.data._id, paymentMethod: "cod" }),
    });
    const orderBody = (await order.json()) as { ok: boolean; data: { order: { orderNumber: string; total: number } } };
    assert.equal(order.status, 201, JSON.stringify(orderBody));
    assert.match(orderBody.data.order.orderNumber, /^VED-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    assert.equal(orderBody.data.order.total, 240);

    const admin = await fetch(`${base}/api/v1/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
    });
    assert.equal(admin.status, 200);
    const adminCookie = cookiesFrom(admin);
    const list = await fetch(`${base}/api/v1/admin/orders?q=${orderBody.data.order.orderNumber}`, { headers: { Cookie: adminCookie } });
    const listBody = (await list.json()) as { data: { orderNumber: string }[] };
    assert.equal(list.status, 200);
    assert.equal(listBody.data.some((item) => item.orderNumber === orderBody.data.order.orderNumber), true);

    await Order.deleteOne({ orderNumber: orderBody.data.order.orderNumber });
    await Customer.deleteOne({ phone: "+919000000099" });
  } finally {
    await Product.deleteOne({ _id: product._id });
    server.close();
    const mongoose = await import("mongoose");
    await mongoose.default.disconnect();
  }
});
