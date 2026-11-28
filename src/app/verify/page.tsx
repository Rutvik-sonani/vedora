import type { Metadata } from "next";
import { OtpScreen } from "@/components/AuthScreens";

export const metadata: Metadata = {
  title: "Enter the code",
  description: "Confirm the one-time code for a VEDORA customer account.",
};

export default function VerifyPage() {
  return <OtpScreen />;
}
