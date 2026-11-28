import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { loadApplicationFromEnv, type FeatureFlags } from "../../shared/application-config";
import { createApp } from "./app";

process.env.NODE_ENV = "test";

async function listen() {
  const server = createApp(loadApplicationFromEnv({})).listen(0);
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  return {
    port: address.port,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

test("the public config includes the store and commerce routes stay available", async () => {
  const running = await listen();
  try {
    const config = await fetch(`http://127.0.0.1:${running.port}/api/v1/config`);
    assert.equal(config.status, 200);
    const body = (await config.json()) as { ok: boolean; data: { features: FeatureFlags } };
    assert.equal(body.ok, true);
    assert.equal("version" in body.data, false);
    assert.equal(body.data.features.cartEnabled, true);
    assert.equal(body.data.features.onlinePaymentsEnabled, false);
    assert.equal("adminEnabled" in body.data, false);

    const cart = await fetch(`http://127.0.0.1:${running.port}/api/v1/cart`);
    assert.equal(cart.status, 503);

    const admin = await fetch(`http://127.0.0.1:${running.port}/api/v1/admin/orders`);
    assert.equal(admin.status, 503);
  } finally {
    await running.close();
  }
});
