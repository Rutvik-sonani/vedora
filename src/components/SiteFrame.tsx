"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { CartPreview } from "./CartPreview";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { api } from "@/lib/browser-api";

export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return <>{children}</>;
  return (
    <>
      <AnnouncementBar />
      <Navbar />
      <CartPreview />
      <main id="main">{children}</main>
      <Footer />
    </>
  );
}

function AnnouncementBar() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    api<{ message: string }[]>("/api/v1/announcements")
      .then((items) => setMessage(items[0]?.message ?? ""))
      .catch(() => setMessage(""));
  }, []);
  if (!message) return null;
  return <p className="bg-forest px-4 py-2 text-center text-[0.72rem] uppercase tracking-[0.18em] text-cream">{message}</p>;
}
