import { Schema, model, models } from "mongoose";
import { PERMISSIONS } from "../../../shared/permissions";

const roleSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    permissions: [{ type: String, enum: PERMISSIONS }],
  },
  { timestamps: true },
);

const adminUserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: Schema.Types.ObjectId, ref: "Role", required: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const otpSchema = new Schema(
  {
    phone: { type: String, required: true, index: true },
    codeHash: { type: String, required: true },
    purpose: { type: String, enum: ["login", "phone_change"], required: true },
    expiresAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const otpDispatchSchema = new Schema(
  {
    phone: { type: String, required: true, index: true },
    ip: { type: String, default: "", index: true },
    createdAt: { type: Date, default: Date.now },
  },
);

otpDispatchSchema.index({ createdAt: 1 }, { expireAfterSeconds: 48 * 60 * 60 });

const auditLogSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, default: null },
    actorType: { type: String, enum: ["admin", "customer", "system"], required: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String, default: "" },
    targetId: { type: String, default: "" },
    metadata: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: "" },
  },
  { timestamps: true },
);

const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

const sessionSchema = new Schema(
  {
    actorType: { type: String, enum: ["customer", "admin"], required: true },
    actorId: { type: Schema.Types.ObjectId, required: true, index: true },
    refreshHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Role = models.Role || model("Role", roleSchema);
export const Session = models.Session || model("Session", sessionSchema);
export const AdminUser = models.AdminUser || model("AdminUser", adminUserSchema);
export const OtpVerification = models.OtpVerification || model("OtpVerification", otpSchema);
export const OtpDispatch = models.OtpDispatch || model("OtpDispatch", otpDispatchSchema);
export const AuditLog = models.AuditLog || model("AuditLog", auditLogSchema);
export const Setting = models.Setting || model("Setting", settingSchema);
