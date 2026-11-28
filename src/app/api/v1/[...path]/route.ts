import { NextResponse } from "next/server";

const apiOrigin = process.env.VEDORA_API_URL ?? "http://127.0.0.1:4000";

async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const incoming = new URL(request.url);
  const headers = new Headers(request.headers);
  headers.delete("host");
  const response = await fetch(`${apiOrigin}/api/v1/${path.join("/")}${incoming.search}`, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
    redirect: "manual",
  });
  const outgoing = new Headers();
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "set-cookie") outgoing.append(key, value);
  });
  for (const cookie of response.headers.getSetCookie()) outgoing.append("set-cookie", cookie);
  return new NextResponse(await response.arrayBuffer(), { status: response.status, headers: outgoing });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
