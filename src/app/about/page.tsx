import type { Metadata } from "next";
import { AboutSection } from "@/components/AboutSection";
import { InquiryCta } from "@/components/InquiryCta";
import { LeadershipSection } from "@/components/LeadershipSection";
export const metadata: Metadata = {
  title: "About Us",
  description:
    "VEDORA CRUNCHY FOOD LLP develops dehydrated foods, nutritional powders, and herbal ingredients in Surat, led by Samir Dudheliya and Vishal Beladiya.",
};

export default function AboutPage() {
  return (
    <>
      <AboutSection asPage />
      <LeadershipSection />
      <InquiryCta />
    </>
  );
}
