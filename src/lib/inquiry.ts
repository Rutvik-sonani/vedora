export type DivisionChoice = "naturals" | "nutrition" | "both";

export type InquiryPayload = {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  country: string;
  division: DivisionChoice;
  product: string;
  quantity: string;
  message: string;
  website?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const divisions = new Set<DivisionChoice>(["naturals", "nutrition", "both"]);

function text(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

export function validateInquiry(input: Partial<InquiryPayload>) {
  const errors: Record<string, string> = {};
  const value: InquiryPayload = {
    fullName: text(input.fullName, 120),
    companyName: text(input.companyName, 160),
    email: text(input.email, 160),
    phone: text(input.phone, 40),
    country: text(input.country, 80),
    division: text(input.division, 20) as DivisionChoice,
    product: text(input.product, 160),
    quantity: text(input.quantity, 80),
    message: text(input.message, 2000),
    website: text(input.website, 200),
  };

  if (value.fullName.length < 2) errors.fullName = "Enter your full name.";
  if (value.companyName.length < 2) errors.companyName = "Enter your company name.";
  if (!emailPattern.test(value.email)) errors.email = "Enter a valid email address.";
  const digits = value.phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) errors.phone = "Enter a valid phone number.";
  if (value.country.length < 2) errors.country = "Enter your country.";
  if (!divisions.has(value.division)) errors.division = "Select a division.";
  if (value.message.length < 10) errors.message = "Please share a short note about your requirement.";

  return {
    errors,
    valid: Object.keys(errors).length === 0,
    value,
  };
}
