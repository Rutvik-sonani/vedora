import type { Metadata } from "next";
import { Cormorant_Garamond, Outfit } from "next/font/google";
import { SiteFrame } from "@/components/SiteFrame";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const sans = Outfit({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-outfit",
  display: "swap",
});

const description =
  "Explore VEDORA NATURALS and VEDORA NUTRITION, offering dehydrated fruit and vegetable products, nutritional powders, and botanical ingredients.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "VEDORA CRUNCHY FOOD LLP | Dehydrated Foods & Nutrition Powders",
    template: "%s | VEDORA CRUNCHY FOOD LLP",
  },
  description,
  icons: {
    icon: "/brand/logo.jpg",
    apple: "/brand/logo.jpg",
  },
  openGraph: {
    title: "VEDORA CRUNCHY FOOD LLP | Dehydrated Foods & Nutrition Powders",
    description,
    type: "website",
    siteName: "VEDORA CRUNCHY FOOD LLP",
    locale: "en_IN",
    images: [
      {
        url: "/images/dried-bowl.jpg",
        width: 1600,
        height: 2133,
        alt: "Dehydrated fruit slices in a white bowl",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "VEDORA CRUNCHY FOOD LLP | Dehydrated Foods & Nutrition Powders",
    description,
    images: ["/images/dried-bowl.jpg"],
  },
};

export const viewport = {
  themeColor: "#123B20",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-screen overflow-x-hidden bg-cream text-ink antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <SiteFrame>{children}</SiteFrame>
      </body>
    </html>
  );
}
