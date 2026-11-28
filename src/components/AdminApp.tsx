"use client";

import { FormEvent, useEffect, useState } from "react";
import { BadgePercent, BarChart3, CircleHelp, ExternalLink, Image as ImageIcon, Layers, LayoutDashboard, LogOut, Mail, Menu, Package, ShoppingBag, Star, Ticket, Truck, Users, Warehouse, X, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/browser-api";
import { BannersPanel, DivisionsPanel, ProductsPanel } from "./admin/catalog";
import { CouponsPanel, CustomersPanel, InventoryPanel, OffersPanel, OrdersPanel, ReviewsPanel } from "./admin/commerce";
import { DashboardPanel, InquiriesPanel, QuestionsPanel, ReportsPanel, ShippingPanel } from "./admin/office";
import { refresh } from "./admin/ui";

const titles = {
  dashboard: "Dashboard",
  products: "Products",
  divisions: "Divisions",
  orders: "Orders",
  customers: "Customers",
  inventory: "Inventory",
  coupons: "Coupons",
  offers: "Offers",
  reviews: "Reviews",
  inquiries: "Inquiries",
  questions: "Questions",
  banners: "Banners",
  shipping: "Shipping",
  reports: "Reports",
};

type Section = keyof typeof titles;

const nav: { group: string; items: { id: Section; label: string; icon: LucideIcon }[] }[] = [
  { group: "Overview", items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  { group: "Catalogue", items: [{ id: "products", label: "Products", icon: Package }, { id: "divisions", label: "Divisions", icon: Layers }] },
  { group: "Store", items: [{ id: "orders", label: "Orders", icon: ShoppingBag }, { id: "customers", label: "Customers", icon: Users }, { id: "inventory", label: "Inventory", icon: Warehouse }, { id: "coupons", label: "Coupons", icon: Ticket }, { id: "offers", label: "Offers", icon: BadgePercent }, { id: "reviews", label: "Reviews", icon: Star }] },
  { group: "Website", items: [{ id: "inquiries", label: "Inquiries", icon: Mail }, { id: "questions", label: "Questions", icon: CircleHelp }, { id: "banners", label: "Banners", icon: ImageIcon }, { id: "shipping", label: "Shipping", icon: Truck }] },
  { group: "Insight", items: [{ id: "reports", label: "Reports", icon: BarChart3 }] },
];

function isSection(value: string): value is Section {
  return value in titles;
}

export function AdminApp() {
  const router = useRouter();
  const [session, setSession] = useState<"checking" | "in" | "out">("checking");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [section, setSection] = useState<Section>("dashboard");
  const [menu, setMenu] = useState(true);

  useEffect(() => {
    function applyHash() {
      const hash = window.location.hash.replace("#", "");
      if (hash === "categories") {
        window.history.replaceState(null, "", "#products");
        setSection("products");
      } else if (hash === "pages" || hash === "staff") {
        window.history.replaceState(null, "", "#dashboard");
        setSection("dashboard");
      } else if (isSection(hash)) setSection(hash);
    }
    applyHash();
    window.addEventListener("hashchange", applyHash);
    api("/api/v1/admin/me", {}, refresh).then(() => setSession("in")).catch(() => setSession("out"));
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  function open(next: Section) {
    setSection(next);
    if (window.matchMedia("(max-width: 1023px)").matches) setMenu(false);
    window.history.replaceState(null, "", `#${next}`);
  }

  async function login(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      await api("/api/v1/admin/login", { method: "POST", body: JSON.stringify({ email, password }) }, refresh);
      setSession("in");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Login failed.");
    }
  }

  async function logout() {
    await api("/api/v1/admin/logout", { method: "POST" }, refresh).catch(() => undefined);
    setSession("out");
  }

  if (session === "checking") {
    return <p className="px-6 py-16 text-sm text-ink/70">Checking the admin session.</p>;
  }

  if (session === "out") {
    return (
      <form onSubmit={login} className="mx-auto mt-16 max-w-md border border-beige bg-white p-5 sm:mt-24 sm:p-8">
        <p className="text-[0.68rem] uppercase tracking-[0.16em] text-gold">VEDORA</p>
        <h1 className="mt-2 font-display text-3xl text-forest">Admin sign in</h1>
        <p className="mt-2 text-sm text-ink/70">Use the admin email and password from the server environment.</p>
        <label className="mt-6 block text-sm text-forest">Email<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required autoComplete="username" className="mt-2 w-full border border-beige px-3 py-3" /></label>
        <label className="mt-3 block text-sm text-forest">Password<input value={password} onChange={(event) => setPassword(event.target.value)} type="password" required autoComplete="current-password" className="mt-2 w-full border border-beige px-3 py-3" /></label>
        {message ? <p className="mt-3 text-sm">{message}</p> : null}
        <button className="mt-4 bg-forest px-4 py-3 text-xs uppercase tracking-[0.14em] text-cream">Sign in</button>
      </form>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-cream text-ink">
      {menu ? <button type="button" aria-label="Close sidebar" className="fixed inset-0 z-30 bg-forest/40 lg:hidden" onClick={() => setMenu(false)} /> : null}
      <aside className={`fixed inset-y-0 left-0 z-40 flex h-dvh shrink-0 flex-col overflow-hidden bg-forest text-cream transition-[width,transform] duration-200 lg:static ${menu ? "w-64 translate-x-0" : "invisible w-64 -translate-x-full lg:visible lg:w-[4.5rem] lg:translate-x-0"}`}>
        <div className={`flex items-center border-b border-cream/15 ${menu ? "justify-between gap-3 px-4 py-5" : "justify-center px-2 py-4"}`}>
          <div className={menu ? "min-w-0" : "hidden"}>
            <p className="text-[0.68rem] uppercase tracking-[0.18em] text-gold">VEDORA</p>
            <p className="mt-1 font-display text-2xl">Admin</p>
          </div>
          <button type="button" onClick={() => setMenu((open) => !open)} aria-label={menu ? "Close sidebar" : "Open sidebar"} title={menu ? "Close sidebar" : "Open sidebar"} className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-cream/30 text-cream">
            {menu ? <X className="h-4 w-4" strokeWidth={1.75} /> : <Menu className="h-4 w-4" strokeWidth={1.75} />}
          </button>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-4">
          {nav.map((group) => (
            <div key={group.group} className="mb-4">
              <p className={`px-3 text-[0.62rem] uppercase tracking-[0.16em] text-cream/50 ${menu ? "" : "lg:sr-only"}`}>{group.group}</p>
              <div className="mt-1 grid">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button key={item.id} type="button" onClick={() => open(item.id)} title={item.label} className={`flex items-center gap-3 px-3 py-2 text-left text-sm ${menu ? "" : "lg:justify-center lg:px-0"} ${section === item.id ? "bg-cream text-forest" : "text-cream/90 hover:bg-cream/10"}`}>
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className={menu ? "" : "lg:sr-only"}>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="grid gap-1 border-t border-cream/15 p-2">
          <button type="button" onClick={() => router.push("/")} title="View website" className={`flex items-center gap-3 px-3 py-2 text-left text-sm text-cream/90 hover:bg-cream/10 ${menu ? "" : "lg:justify-center lg:px-0"}`}>
            <ExternalLink className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span className={menu ? "" : "lg:sr-only"}>View website</span>
          </button>
          <button type="button" onClick={() => void logout()} title="Sign out" className={`flex items-center gap-3 px-3 py-2 text-left text-sm text-cream/90 hover:bg-cream/10 ${menu ? "" : "lg:justify-center lg:px-0"}`}>
            <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            <span className={menu ? "" : "lg:sr-only"}>Sign out</span>
          </button>
        </div>
      </aside>
      <div className="flex h-dvh min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 items-center gap-3 border-b border-beige bg-cream px-4 py-3 lg:px-6">
          <button type="button" onClick={() => setMenu(true)} aria-label="Open sidebar" title="Open sidebar" className={`${menu ? "hidden" : "inline-flex"} h-9 w-9 items-center justify-center border border-beige bg-white text-forest lg:hidden`}><Menu className="h-4 w-4" strokeWidth={1.75} /></button>
          <h1 className="font-display text-2xl text-forest">{titles[section]}</h1>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 lg:px-6">
          {section === "dashboard" ? <DashboardPanel onOpen={(next) => { if (isSection(next)) open(next); }} /> : null}
          {section === "products" ? <ProductsPanel /> : null}
          {section === "divisions" ? <DivisionsPanel /> : null}
          {section === "orders" ? <OrdersPanel /> : null}
          {section === "customers" ? <CustomersPanel /> : null}
          {section === "inventory" ? <InventoryPanel /> : null}
          {section === "coupons" ? <CouponsPanel /> : null}
          {section === "offers" ? <OffersPanel /> : null}
          {section === "reviews" ? <ReviewsPanel /> : null}
          {section === "inquiries" ? <InquiriesPanel /> : null}
          {section === "questions" ? <QuestionsPanel /> : null}
          {section === "banners" ? <BannersPanel /> : null}
          {section === "shipping" ? <ShippingPanel /> : null}
          {section === "reports" ? <ReportsPanel /> : null}
        </div>
      </div>
    </div>
  );
}
