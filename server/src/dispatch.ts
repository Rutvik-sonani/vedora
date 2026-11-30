import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { PassThrough } from "node:stream";
import { loadApplicationFromEnv } from "../../shared/application-config";
import { createApp } from "./app";
import { connectDatabase, databaseStatus } from "./db";
import { ensureAdminFromEnv } from "./seed";

type ExpressApp = ReturnType<typeof createApp>;

let app: ExpressApp | null = null;
let starting: Promise<void> | null = null;
let adminReady = false;
let lastAttempt = 0;

function application() {
  app ??= createApp(loadApplicationFromEnv(process.env));
  return app;
}

async function prepare() {
  if (databaseStatus() === "connected") {
    if (!adminReady) {
      adminReady = true;
      await ensureAdminFromEnv();
    }
    return;
  }
  if (databaseStatus() === "error" && Date.now() - lastAttempt < 15000) return;
  if (!starting) {
    lastAttempt = Date.now();
    starting = connectDatabase(process.env.MONGODB_URI).finally(() => {
      starting = null;
    });
  }
  await starting;
  if (databaseStatus() === "connected" && !adminReady) {
    adminReady = true;
    await ensureAdminFromEnv();
  }
}

class CaptureSocket extends PassThrough {
  remoteAddress = "127.0.0.1";
  encrypted = true;
  destroySoon() {
    this.end();
  }
}

export function invokeExpress(request: Request, urlPath: string) {
  const handler = application();
  return new Promise<Response>((resolve, reject) => {
    const socket = new CaptureSocket();
    const req = new IncomingMessage(socket as unknown as Socket);
    req.method = request.method;
    req.url = urlPath;
    req.headers = Object.fromEntries(request.headers);
    req.httpVersion = "1.1";
    req.httpVersionMajor = 1;
    req.httpVersionMinor = 1;
    const res = new ServerResponse(req);
    res.assignSocket(socket as unknown as Socket);
    const chunks: Buffer[] = [];
    const raw: Buffer[] = [];
    const headers = new Headers();
    let settled = false;
    socket.on("data", (chunk: Buffer | string) => {
      raw.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    const finish = () => {
      if (settled) return;
      settled = true;
      headers.delete("transfer-encoding");
      headers.delete("content-length");
      let body = Buffer.concat(chunks);
      if (!body.length) {
        const message = Buffer.concat(raw).toString("latin1");
        const splitAt = message.indexOf("\r\n\r\n");
        body = Buffer.from(splitAt === -1 ? "" : message.slice(splitAt + 4), "latin1");
      }
      resolve(new Response(new Uint8Array(body), { status: res.statusCode || 200, headers }));
    };
    const originalSetHeader = res.setHeader.bind(res);
    res.setHeader = ((name: string, value: string | number | readonly string[]) => {
      if (name.toLowerCase() === "set-cookie") {
        const cookies = Array.isArray(value) ? value : [value];
        for (const cookie of cookies) headers.append("set-cookie", String(cookie));
      } else {
        headers.set(name, Array.isArray(value) ? value.map(String).join(", ") : String(value));
      }
      try {
        return originalSetHeader(name, value);
      } catch {
        return res;
      }
    }) as ServerResponse["setHeader"];
    const originalWrite = res.write.bind(res);
    res.write = ((chunk: unknown, encoding?: BufferEncoding, callback?: () => void) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), typeof encoding === "string" ? encoding : undefined));
      try {
        return originalWrite(chunk as never, encoding as never, callback as never);
      } catch {
        callback?.();
        return true;
      }
    }) as ServerResponse["write"];
    const originalEnd = res.end.bind(res);
    res.end = ((chunk?: unknown, encoding?: BufferEncoding, callback?: () => void) => {
      try {
        return originalEnd(chunk as never, encoding as never, callback as never);
      } catch {
        finish();
        return res;
      }
    }) as ServerResponse["end"];
    res.on("finish", finish);
    res.on("error", () => finish());

    void (async () => {
      if (request.method !== "GET" && request.method !== "HEAD") {
        req.push(Buffer.from(await request.arrayBuffer()));
      }
      req.push(null);
      handler(req, res);
      if (res.writableEnded) finish();
    })().catch(reject);
  });
}

export async function dispatchApi(request: Request) {
  await prepare();
  const url = new URL(request.url);
  return invokeExpress(request, `${url.pathname}${url.search}`);
}
