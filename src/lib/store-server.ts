import { storeGet as fetchStore } from "./store-api";

export async function storeGet<T>(path: string): Promise<T | null> {
  const origin = process.env.API_ORIGIN || process.env.VEDORA_API_URL;
  if (origin) return fetchStore<T>(path);
  try {
    const { dispatchApi } = await import("../../server/src/dispatch");
    const response = await dispatchApi(new Request(`http://vedora.local${path}`));
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: T };
    return body.data ?? null;
  } catch {
    return null;
  }
}
