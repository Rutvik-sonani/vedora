import type { Metadata } from "next";
import { SignUpScreen } from "@/components/AuthScreens";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a VEDORA customer account with your name, email, and mobile number.",
};

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  return <SignUpScreen returnTo={params.next} />;
}
