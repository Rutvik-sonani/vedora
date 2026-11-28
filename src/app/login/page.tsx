import type { Metadata } from "next";
import { SignInScreen } from "@/components/AuthScreens";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to a VEDORA customer account with a mobile number and a one-time code.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  return <SignInScreen returnTo={params.next} />;
}
