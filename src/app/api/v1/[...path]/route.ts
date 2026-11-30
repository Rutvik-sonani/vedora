import { NextResponse } from "next/server";
import { dispatchApi } from "../../../../../server/src/dispatch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const apiOrigin = process.env.VEDORA_API_URL;

async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const incoming = new URL(request.url);
  const targetPath = `/api/v1/${path.join("/")}${incoming.search}`;
  if (!apiOrigin) {
    return dispatchApi(new Request(new URL(targetPath, incoming.origin), request));
  }

  try {
    const headers = new Headers(request.headers);
    headers.delete("host");
    const response = await fetch(`${apiOrigin}${targetPath}`, {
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
  } catch {
    return NextResponse.json({ ok: false, message: "The API could not be reached." }, { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
