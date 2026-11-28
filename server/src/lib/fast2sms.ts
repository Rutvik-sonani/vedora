import { HttpError } from "./security";

const endpoint = "https://www.fast2sms.com/dev/bulkV2";

export function fast2SmsConfigured() {
  return Boolean(process.env.FAST2SMS_API_KEY?.trim());
}

/** Builds the Fast2SMS body. DLT is used when a sender ID and template ID are set. */
export function fast2SmsPayload(code: string, phoneE164: string) {
  const mobile = phoneE164.replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    throw new HttpError(400, "Enter a 10-digit Indian mobile number for the verification SMS.");
  }
  const senderId = process.env.FAST2SMS_SENDER_ID?.trim() ?? "";
  const messageId = process.env.FAST2SMS_MESSAGE_ID?.trim() ?? "";
  if (senderId && !/^[A-Za-z]{3,6}$/.test(senderId)) {
    throw new HttpError(500, "FAST2SMS_SENDER_ID must be the 3 to 6 letter DLT header.");
  }
  if ((senderId && !messageId) || (!senderId && messageId)) {
    throw new HttpError(500, "Set both FAST2SMS_SENDER_ID and FAST2SMS_MESSAGE_ID for the DLT template.");
  }
  if (senderId && messageId) {
    return {
      mobile,
      body: { route: "dlt", sender_id: senderId, message: messageId, variables_values: code, numbers: mobile, flash: "0" },
    };
  }
  return {
    mobile,
    body: { route: "otp", variables_values: code, numbers: mobile, flash: "0" },
  };
}

export function orderSmsConfigured() {
  return Boolean(process.env.FAST2SMS_API_KEY?.trim() && process.env.FAST2SMS_SENDER_ID?.trim() && process.env.FAST2SMS_ORDER_MESSAGE_ID?.trim());
}

export async function sendFast2SmsTemplate(messageId: string, variables: string, phoneE164: string) {
  const apiKey = process.env.FAST2SMS_API_KEY?.trim();
  const senderId = process.env.FAST2SMS_SENDER_ID?.trim() ?? "";
  if (!apiKey || !senderId || !messageId) return false;
  const mobile = phoneE164.replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(mobile)) return false;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { authorization: apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ route: "dlt", sender_id: senderId, message: messageId, variables_values: variables, numbers: mobile, flash: "0" }),
  });
  const payload = (await response.json().catch(() => null)) as { return?: boolean } | null;
  if (!response.ok || payload?.return === false) throw new HttpError(502, "The order SMS could not be sent.");
  return true;
}

export async function sendFast2SmsOtp(code: string, phoneE164: string) {
  const apiKey = process.env.FAST2SMS_API_KEY?.trim();
  if (!apiKey) return false;
  const { body } = fast2SmsPayload(code, phoneE164);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { authorization: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new HttpError(502, "The verification SMS could not be sent.");
  }
  const payload = (await response.json().catch(() => null)) as { return?: boolean; message?: string | string[] } | null;
  if (!response.ok || payload?.return === false) {
    const detail = Array.isArray(payload?.message) ? payload.message.join(" ") : payload?.message;
    const safe = detail && detail.length < 160 && !detail.toLowerCase().includes("authorization") ? ` ${detail}` : "";
    throw new HttpError(502, `The verification SMS could not be sent.${safe}`);
  }
  return true;
}
