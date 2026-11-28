export class ApiError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}, refreshPath = "/api/v1/auth/refresh"): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, { ...init, headers, credentials: "include" });
  if (response.status === 401 && !path.endsWith("/refresh") && !path.endsWith("/login") && !path.endsWith("/verify-otp")) {
    const refresh = await fetch(refreshPath, { method: "POST", credentials: "include" });
    if (refresh.ok) return api<T>(path, init, refreshPath);
  }
  const body = (await response.json().catch(() => null)) as { ok?: boolean; message?: string; data?: T } | null;
  if (!response.ok || body?.ok === false) throw new ApiError(body?.message || "The request could not be completed.");
  return body?.data as T;
}
