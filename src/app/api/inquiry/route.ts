import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { validateInquiry } from "@/lib/inquiry";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "The inquiry could not be read." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false, message: "The inquiry could not be read." }, { status: 400 });
  }

  const result = validateInquiry(body);
  if (!result.valid || !result.value) {
    return NextResponse.json(
      { ok: false, message: "Please complete the highlighted fields.", errors: result.errors },
      { status: 400 },
    );
  }

  if (result.value.website) {
    return NextResponse.json({ ok: true });
  }

  const { website: _website, ...inquiry } = result.value;
  const record = { ...inquiry, receivedAt: new Date().toISOString() };

  try {
    const directory = path.join(process.cwd(), "data", "inquiries");
    await mkdir(directory, { recursive: true });
    await appendFile(path.join(directory, "inbox.jsonl"), `${JSON.stringify(record)}\n`, "utf8");
  } catch {
    return NextResponse.json(
      { ok: false, message: "The inquiry could not be saved. Please try again." },
      { status: 500 },
    );
  }

  const webhook = process.env.INQUIRY_WEBHOOK_URL;
  if (webhook) {
    try {
      const forwarded = await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
      if (!forwarded.ok) {
        return NextResponse.json(
          { ok: false, message: "The inquiry was saved, but email delivery did not complete. Please try again." },
          { status: 502 },
        );
      }
    } catch {
      return NextResponse.json(
        { ok: false, message: "The inquiry was saved, but email delivery did not complete. Please try again." },
        { status: 502 },
      );
    }
  }

  return NextResponse.json({ ok: true });
}
