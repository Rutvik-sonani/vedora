import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Response } from "express";
import jwt from "jsonwebtoken";
import { Session } from "../models/access";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public errors?: Record<string, string>,
  ) {
    super(message);
  }
}

export function secret() {
  const value = process.env.JWT_SECRET ?? "";
  if (value.length < 16) {
    throw new HttpError(500, "Authentication is not configured.");
  }
  return value;
}

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function hashOtp(code: string) {
  return sha256(`${process.env.OTP_PEPPER || secret()}:${code}`);
}

export function newOtpCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function otpHashesMatch(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function debugOtpAllowed() {
  return process.env.OTP_DEBUG === "true" && process.env.NODE_ENV !== "production";
}

export function normalizePhone(input: string, countryCode = "91") {
  const country = countryCode.replace(/\D/g, "") || "91";
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith(country) && digits.length > country.length + 6) {
    digits = digits.slice(country.length);
  }
  if (digits.length < 8 || digits.length > 12) {
    throw new HttpError(400, "Enter a valid phone number.");
  }
  return `+${country}${digits}`;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function checkPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

type ActorType = "customer" | "admin";

const cookieBase = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
});

export function cookieNames(actorType: ActorType) {
  return actorType === "admin"
    ? { access: "vedora_admin", refresh: "vedora_admin_refresh" }
    : { access: "vedora_customer", refresh: "vedora_customer_refresh" };
}

export async function issueSession(actorType: ActorType, actorId: string, res: Response) {
  const refreshRaw = randomBytes(32).toString("hex");
  const session = await Session.create({
    actorType,
    actorId,
    refreshHash: sha256(refreshRaw),
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
  });
  const access = jwt.sign({ sub: actorId, actorType, sid: String(session._id), typ: "access" }, secret(), { expiresIn: "15m" });
  const refresh = jwt.sign({ sub: actorId, actorType, sid: String(session._id), typ: "refresh", jti: refreshRaw }, secret(), { expiresIn: "30d" });
  const names = cookieNames(actorType);
  res.cookie(names.access, access, { ...cookieBase(), maxAge: 15 * 60 * 1000 });
  res.cookie(names.refresh, refresh, { ...cookieBase(), maxAge: 30 * 24 * 60 * 60 * 1000 });
}

export function clearSessionCookies(actorType: ActorType, res: Response) {
  const names = cookieNames(actorType);
  res.clearCookie(names.access, cookieBase());
  res.clearCookie(names.refresh, cookieBase());
}

export type AccessToken = { sub: string; actorType: ActorType; sid: string; typ: "access" | "refresh"; jti?: string };

export function readAccess(token: string | undefined, actorType: ActorType): AccessToken {
  if (!token) throw new HttpError(401, "Authentication is required.");
  try {
    const payload = jwt.verify(token, secret()) as AccessToken;
    if (payload.typ !== "access" || payload.actorType !== actorType) {
      throw new HttpError(401, "Authentication is required.");
    }
    return payload;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, "Authentication is required.");
  }
}

export async function rotateRefresh(token: string | undefined, actorType: ActorType, res: Response) {
  if (!token) throw new HttpError(401, "Authentication is required.");
  let payload: AccessToken;
  try {
    payload = jwt.verify(token, secret()) as AccessToken;
  } catch {
    throw new HttpError(401, "Authentication is required.");
  }
  if (payload.typ !== "refresh" || payload.actorType !== actorType || !payload.jti) {
    throw new HttpError(401, "Authentication is required.");
  }
  const session = await Session.findOne({ _id: payload.sid, actorType, revokedAt: null, expiresAt: { $gt: new Date() } });
  if (!session || !otpHashesMatch(session.refreshHash, sha256(payload.jti))) {
    throw new HttpError(401, "Authentication is required.");
  }
  session.revokedAt = new Date();
  await session.save();
  await issueSession(actorType, payload.sub, res);
  return payload.sub;
}

export async function revokeSession(sessionId: string | undefined) {
  if (!sessionId) return;
  await Session.updateOne({ _id: sessionId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}
