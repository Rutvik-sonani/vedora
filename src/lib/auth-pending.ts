export type AuthIntent = "signin" | "signup";

export type PendingOtp = {
  intent: AuthIntent;
  phone: string;
  fullName: string;
  email: string;
  debugCode: string;
  retryAfterSeconds: number;
  sentAt: number;
  returnTo: string;
};

const key = "vedora-pending-otp";

export function savePendingOtp(value: PendingOtp) {
  sessionStorage.setItem(key, JSON.stringify(value));
}

export function readPendingOtp(): PendingOtp | null {
  const raw = sessionStorage.getItem(key);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as PendingOtp;
    if (!value.phone || (value.intent !== "signin" && value.intent !== "signup")) return null;
    return value;
  } catch {
    return null;
  }
}

export function clearPendingOtp() {
  sessionStorage.removeItem(key);
}

export function safeReturnPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/account";
  return value;
}
