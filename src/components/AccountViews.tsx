"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/browser-api";
import { cn } from "@/lib/cn";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { OrderReviewForm } from "@/components/ReviewForm";

type Profile = { fullName: string; email: string; phone: string; emailVerified?: boolean; phoneVerified?: boolean; createdAt?: string };
type Address = { _id: string; fullName: string; phone: string; line1: string; line2?: string; landmark?: string; city: string; state: string; postalCode: string; country: string; addressType?: string; isDefault?: boolean };
type Order = {
  id: string;
  orderNumber: string;
  total: number;
  fulfillmentStatus: string;
  paymentStatus: string;
  createdAt?: string;
  shipment?: { courierName?: string; trackingNumber?: string; trackingUrl?: string } | null;
  history?: { to: string; at?: string; remarks?: string }[];
  paymentMethod?: string;
};

const accountLinks = [
  ["/account", "Overview"],
  ["/account/orders", "Orders"],
  ["/wishlist", "Wishlist"],
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav className="mt-6 flex flex-wrap gap-2" aria-label="Account">
      {accountLinks.map(([href, label]) => {
        const active = href === "/account" ? pathname === "/account" : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("whitespace-nowrap px-3 py-2 text-[0.72rem] uppercase tracking-[0.14em]", active ? "bg-forest text-cream" : "border border-beige bg-white text-forest")}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AccountHome() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    Promise.all([
      api<Profile>("/api/v1/customer/profile"),
      api<Order[]>("/api/v1/customer/orders"),
      api<Address[]>("/api/v1/customer/addresses"),
    ]).then(([nextProfile, nextOrders, nextAddresses]) => {
      setProfile(nextProfile);
      setOrders(nextOrders);
      setAddresses(nextAddresses);
    }).catch((error: Error) => setMessage(error.message));
  }, []);

  const [confirmLogout, setConfirmLogout] = useState(false);

  async function logout() {
    await api("/api/v1/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  if (!profile) {
    if (message.toLowerCase().includes("authentication")) return <p className="mt-8 text-ink/70"><Link href="/login?next=/account" className="underline decoration-gold">Sign in to see your account.</Link></p>;
    return <p className="mt-8 text-ink/70">{message || "Loading your account."}</p>;
  }
  const address = addresses.find((item) => item.isDefault) ?? addresses[0];
  return (
    <div className="mt-8 grid gap-4">
      <article className="border border-beige bg-white p-6">
        <p className="text-[0.72rem] uppercase tracking-[0.16em] text-gold">Hello</p>
        <h2 className="mt-2 font-display text-4xl text-forest">{profile.fullName || "VEDORA customer"}</h2>
        <p className="mt-3 text-sm text-ink/70">Phone {profile.phone}{profile.phoneVerified ? " · verified" : ""}</p>
        <p className="mt-1 text-sm text-ink/70">{profile.email ? `${profile.email}${profile.emailVerified ? " · verified" : " · not verified"}` : "No email saved yet."}</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Link href="/account/profile" className="inline-flex justify-center border border-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Edit profile</Link>
          <button type="button" onClick={() => setConfirmLogout(true)} className="border border-beige px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Log out</button>
        </div>
      </article>
      {profile.email && !profile.emailVerified ? <EmailVerification onVerified={() => setProfile({ ...profile, emailVerified: true })} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <article className="border border-beige bg-white p-6">
          <h2 className="font-display text-2xl text-forest">Recent orders</h2>
          <div className="mt-4 grid gap-3">
            {orders.slice(0, 3).map((order) => (
              <Link key={order.id} href={`/account/orders/${order.id}`} className="text-sm text-forest">{order.orderNumber}<span className="block text-ink/60">{order.fulfillmentStatus.replaceAll("_", " ")} · ₹{order.total}</span></Link>
            ))}
            {orders.length === 0 ? <p className="text-sm text-ink/70">No orders yet.</p> : null}
          </div>
          <Link href="/account/orders" className="mt-4 inline-flex text-sm text-gold">View orders</Link>
        </article>
        <article className="border border-beige bg-white p-6">
          <h2 className="font-display text-2xl text-forest">Saved address</h2>
          {address ? <p className="mt-4 text-sm text-ink/75">{address.fullName}<span className="block">{address.line1}, {address.city} {address.postalCode}</span></p> : <p className="mt-4 text-sm text-ink/70">No address saved yet.</p>}
          <Link href="/account/addresses" className="mt-4 inline-flex text-sm text-gold">{address ? "Manage addresses" : "Add an address"}</Link>
        </article>
      </div>
      <Notifications />
      <ConfirmDialog open={confirmLogout} title="Log out?" text="You will need to sign in again to see your orders and saved addresses." confirmLabel="Log out" onClose={() => setConfirmLogout(false)} onConfirm={() => void logout()} />
    </div>
  );
}

function EmailVerification({ onVerified }: { onVerified: () => void }) {
  const [code, setCode] = useState("");
  const [debugCode, setDebugCode] = useState("");
  const [message, setMessage] = useState("");

  async function send() {
    setMessage("");
    const result = await api<{ sent: boolean; debugCode?: string }>("/api/v1/customer/email/send", { method: "POST" });
    setDebugCode(result.debugCode ?? "");
    setMessage(result.sent ? "A verification code was sent to your email." : "Enter the verification code shown below. Email sending is not configured yet.");
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    const profile = await api<Profile>("/api/v1/customer/email/verify", { method: "POST", body: JSON.stringify({ code }) });
    if (profile.emailVerified) onVerified();
    setMessage("Email verified.");
  }

  return (
    <form onSubmit={(event) => void verify(event).catch((error: Error) => setMessage(error.message))} className="border border-beige bg-white p-6">
      <h2 className="font-display text-2xl text-forest">Verify email</h2>
      <p className="mt-2 text-sm text-ink/70">Confirm this address so order updates can reach you.</p>
      <button type="button" onClick={() => void send().catch((error: Error) => setMessage(error.message))} className="mt-4 border border-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Send code</button>
      {debugCode ? <p className="mt-3 text-sm text-forest">Development code: {debugCode}</p> : null}
      <label className="mt-4 block text-sm text-forest">
        Verification code
        <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" minLength={6} maxLength={6} required className="mt-2 w-full border border-beige px-3 py-3" />
      </label>
      {message ? <p className="mt-3 text-sm text-forest">{message}</p> : null}
      <button className="mt-4 bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Verify email</button>
    </form>
  );
}

type AddressDraft = { fullName: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; postalCode: string; country: string; addressType: string };

const emptyAddress: AddressDraft = { fullName: "", phone: "", line1: "", line2: "", landmark: "", city: "", state: "", postalCode: "", country: "India", addressType: "home" };

type AddressErrors = Partial<Record<keyof AddressDraft, string>>;

function addressErrors(form: AddressDraft): AddressErrors {
  const errors: AddressErrors = {};
  if (form.fullName.trim().length < 2) errors.fullName = "Enter the full name.";
  const digits = form.phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) errors.phone = "Enter a phone number with 10 to 15 digits.";
  if (form.line1.trim().length < 5) errors.line1 = "Enter the street address.";
  if (form.city.trim().length < 2) errors.city = "Enter the city.";
  if (form.state.trim().length < 2) errors.state = "Enter the state.";
  if (!form.country.trim()) errors.country = "Enter the country.";
  if (form.country.trim().toLowerCase() === "india" && !/^\d{6}$/.test(form.postalCode.trim())) errors.postalCode = "Enter a six-digit PIN code.";
  else if (form.postalCode.trim().length < 4) errors.postalCode = "Enter the PIN code.";
  return errors;
}

export function AddressForm({ addressId, returnTo }: { addressId?: string; returnTo?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<AddressDraft>(emptyAddress);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!addressId) return;
    api<Address[]>("/api/v1/customer/addresses").then((items) => {
      const current = items.find((item) => item._id === addressId);
      if (!current) {
        setMessage("That address could not be found.");
        return;
      }
      setForm({
        fullName: current.fullName,
        phone: current.phone,
        line1: current.line1,
        line2: current.line2 ?? "",
        landmark: current.landmark ?? "",
        city: current.city,
        state: current.state,
        postalCode: current.postalCode,
        country: current.country || "India",
        addressType: current.addressType || "home",
      });
    }).catch((error: Error) => setMessage(error.message));
  }, [addressId]);

  async function save(event: FormEvent) {
    event.preventDefault();
    const nextErrors = addressErrors(form);
    setErrors(nextErrors);
    setMessage("");
    if (Object.keys(nextErrors).length) return;
    const body = { ...form, phone: form.phone.replace(/\D/g, "") };
    const saved = addressId
      ? await api<Address>(`/api/v1/customer/addresses/${addressId}`, { method: "PATCH", body: JSON.stringify(body) })
      : await api<Address>("/api/v1/customer/addresses", { method: "POST", body: JSON.stringify(body) });
    if (returnTo === "/checkout") router.push(`/checkout?address=${saved._id}`);
    else router.push("/account/addresses");
  }

  return (
    <form noValidate onSubmit={(event) => void save(event).catch((error: Error) => setMessage(error.message))} className="mt-8 border border-beige bg-white p-6">
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ["fullName", "Full name", true],
          ["phone", "Phone", true],
          ["line1", "Address", true],
          ["line2", "Apartment, floor", false],
          ["landmark", "Landmark", false],
          ["city", "City", true],
          ["state", "State", true],
          ["postalCode", "PIN code", true],
          ["country", "Country", true],
        ] as const).map(([field, label, required]) => (
          <label key={field} className={`text-sm text-forest ${field === "line1" || field === "line2" ? "sm:col-span-2" : ""}`}>
            {label}
            <input required={required} aria-invalid={Boolean(errors[field])} value={form[field]} onChange={(event) => { setForm({ ...form, [field]: event.target.value }); setErrors((current) => ({ ...current, [field]: undefined })); }} className="mt-2 w-full border border-beige px-3 py-3" />
            {errors[field] ? <span className="text-sm text-[#dc2626]">{errors[field]}</span> : null}
          </label>
        ))}
        <label className="text-sm text-forest">
          Type
          <select required value={form.addressType} onChange={(event) => setForm({ ...form, addressType: event.target.value })} className="mt-2 w-full border border-beige px-3 py-3">
            <option value="home">Home</option>
            <option value="office">Office</option>
            <option value="other">Other</option>
          </select>
        </label>
      </div>
      {message ? <p className="mt-3 text-sm text-forest">{message}</p> : null}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button className="bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">{addressId ? "Save changes" : "Save address"}</button>
        <Link href="/account/addresses" className="inline-flex items-center justify-center border border-beige px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Cancel</Link>
      </div>
    </form>
  );
}

export function AddressBook() {
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [message, setMessage] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Address | null>(null);

  useEffect(() => {
    api<Address[]>("/api/v1/customer/addresses").then(setAddresses).catch((error: Error) => setMessage(error.message));
  }, []);

  async function makeDefault(address: Address) {
    const next = await api<Address>(`/api/v1/customer/addresses/${address._id}`, { method: "PATCH", body: JSON.stringify({ ...address, isDefault: true }) });
    setAddresses((items) => (items ?? []).map((item) => ({ ...item, isDefault: item._id === next._id })));
  }

  async function remove(address: Address) {
    await api(`/api/v1/customer/addresses/${address._id}`, { method: "DELETE" });
    setAddresses((items) => (items ?? []).filter((item) => item._id !== address._id));
  }

  if (!addresses) return <p className="mt-8 text-ink/70">{message || "Loading addresses."}</p>;
  return (
    <div className="mt-8 grid gap-4">
      {addresses.map((address) => (
        <article key={address._id} className="border border-beige bg-white p-5">
          <p className="text-[0.68rem] uppercase tracking-[0.14em] text-gold">{address.addressType || "home"}{address.isDefault ? " · default" : ""}</p>
          <h2 className="mt-2 font-display text-2xl text-forest">{address.fullName}</h2>
          <p className="mt-2 text-sm text-ink/75">{address.line1}, {address.city}, {address.state} {address.postalCode}</p>
          <p className="text-sm text-ink/70">{address.phone}</p>
          <div className="mt-4 flex flex-wrap gap-4">
            <Link href={`/account/addresses/${address._id}`} className="text-sm text-forest">Edit</Link>
            {address.isDefault ? null : <button type="button" onClick={() => void makeDefault(address).catch((error: Error) => setMessage(error.message))} className="text-sm text-forest">Mark as default</button>}
            <button type="button" onClick={() => setPendingDelete(address)} className="text-sm text-forest">Delete</button>
          </div>
        </article>
      ))}
      {addresses.length === 0 ? <p className="text-sm text-ink/70">No saved addresses yet.</p> : null}
      {message ? <p className="text-sm text-forest">{message}</p> : null}
      <Link href="/account/addresses/new" className="inline-flex w-fit bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Add an address</Link>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this address?"
        text={pendingDelete ? `${pendingDelete.fullName}, ${pendingDelete.line1}, ${pendingDelete.city} will be removed from your account.` : ""}
        confirmLabel="Delete address"
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          const address = pendingDelete;
          setPendingDelete(null);
          if (address) void remove(address).catch((error: Error) => setMessage(error.message));
        }}
      />
    </div>
  );
}

function InvoiceActions({ id }: { id: string }) {
  const [html, setHtml] = useState("");
  const [message, setMessage] = useState("");

  async function preview() {
    setMessage("");
    const response = await fetch(`/api/v1/customer/orders/${id}/invoice`, { credentials: "include" });
    const text = await response.text();
    if (!response.ok) {
      setMessage("The invoice could not be opened.");
      return;
    }
    setHtml(text);
  }

  function printInvoice() {
    const frame = document.getElementById(`invoice-${id}`) as HTMLIFrameElement | null;
    frame?.contentWindow?.print();
  }

  return (
    <div className="mt-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button type="button" onClick={() => void preview()} className="text-left text-sm text-gold">Preview invoice</button>
        <a className="text-sm text-gold" href={`/api/v1/customer/orders/${id}/invoice?format=pdf`}>Download PDF invoice</a>
      </div>
      {message ? <p className="mt-2 text-sm">{message}</p> : null}
      {html ? (
        <div className="mt-3 border border-beige bg-white p-3">
          <div className="mb-3 flex gap-3">
            <button type="button" onClick={printInvoice} className="text-sm text-forest">Print</button>
            <button type="button" onClick={() => setHtml("")} className="text-sm text-forest">Close preview</button>
          </div>
          <iframe id={`invoice-${id}`} title="Invoice preview" srcDoc={html} className="h-[920px] w-full bg-white" />
        </div>
      ) : null}
    </div>
  );
}

function Notifications() {
  const [items, setItems] = useState<{ _id: string; title?: string; body?: string; channel?: string; status?: string }[]>([]);
  useEffect(() => {
    api<typeof items>("/api/v1/customer/notifications").then(setItems).catch(() => setItems([]));
  }, []);
  if (!items.length) return null;
  return (
    <div className="mt-6 grid gap-3">
      <h2 className="font-display text-2xl text-forest">Updates</h2>
      {items.slice(0, 8).map((item) => (
        <article key={item._id} className="border border-beige p-4">
          <p className="text-forest">{item.title}</p>
          <p className="mt-1 text-sm text-ink/75">{item.body}</p>
          <p className="mt-1 text-xs uppercase tracking-[0.14em] text-ink/50">{item.channel} · {item.status}</p>
        </article>
      ))}
    </div>
  );
}

export function AccountView() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ fullName?: string; email?: string }>({});
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    api<Profile>("/api/v1/customer/profile").then(setProfile).catch((error: Error) => setMessage(error.message));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    const nextErrors: { fullName?: string; email?: string } = {};
    if (profile.fullName.trim().length < 2) nextErrors.fullName = "Enter your full name.";
    if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) nextErrors.email = "Enter a valid email address.";
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const next = await api<Profile>("/api/v1/customer/profile", { method: "PATCH", body: JSON.stringify({ fullName: profile.fullName, email: profile.email }) });
    setProfile(next);
    setMessage("Profile saved.");
  }

  async function logout() {
    await api("/api/v1/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  if (!profile) return <p>{message || "Loading your account."}</p>;
  return (
    <>
    <form noValidate onSubmit={save} className="max-w-xl border border-beige bg-white p-6">
      <p className="text-sm text-ink/70">Phone {profile.phone}</p>
      <label className="mt-4 block text-sm text-forest">
        Full name
        <input required minLength={2} maxLength={80} aria-invalid={Boolean(fieldErrors.fullName)} value={profile.fullName} onChange={(event) => { setProfile({ ...profile, fullName: event.target.value }); setFieldErrors((current) => ({ ...current, fullName: undefined })); }} className="mt-2 w-full border border-beige px-3 py-3" />
        {fieldErrors.fullName ? <span className="text-sm text-[#dc2626]">{fieldErrors.fullName}</span> : null}
      </label>
      <label className="mt-3 block text-sm text-forest">
        Email
        <input type="email" maxLength={120} aria-invalid={Boolean(fieldErrors.email)} value={profile.email} onChange={(event) => { setProfile({ ...profile, email: event.target.value }); setFieldErrors((current) => ({ ...current, email: undefined })); }} className="mt-2 w-full border border-beige px-3 py-3" />
        {fieldErrors.email ? <span className="text-sm text-[#dc2626]">{fieldErrors.email}</span> : null}
      </label>
      <p className="mt-3 text-sm text-ink/70">{profile.email ? (profile.emailVerified ? "Email verified." : "Email is not verified yet.") : "Add an email if you want order updates."}</p>
      {message ? <p className="mt-3 text-sm">{message}</p> : null}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button className="bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Save</button>
        <button type="button" onClick={() => setConfirmLogout(true)} className="border border-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Log out</button>
      </div>
    </form>
    {profile.email && !profile.emailVerified ? <div className="mt-4 max-w-xl"><EmailVerification onVerified={() => setProfile({ ...profile, emailVerified: true })} /></div> : null}
    <ConfirmDialog open={confirmLogout} title="Log out?" text="You will need to sign in again to see your orders and saved addresses." confirmLabel="Log out" onClose={() => setConfirmLogout(false)} onConfirm={() => void logout()} />
    </>
  );
}

const paymentLabels: Record<string, string> = { cod: "Cash on delivery", online: "Online payment" };

function statusLabel(value: string) {
  return value.replaceAll("_", " ");
}

function when(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

type OrderItem = { productId?: string; name: string; variantLabel?: string; imageUrl?: string; quantity: number; unitPrice: number; lineTotal: number };
type OrderDetailData = Order & {
  items: OrderItem[];
  reviews?: { productId: string; status: string }[];
  shippingAddress?: { fullName?: string; phone?: string; line1?: string; city?: string; state?: string; postalCode?: string };
  subtotal: number;
  discount: number;
  shipping: number;
  customerNote?: string;
  shipment?: { courierName?: string; trackingNumber?: string; trackingUrl?: string; dispatchedAt?: string } | null;
};

export function OrdersView() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    api<Order[]>("/api/v1/customer/orders").then(setOrders).catch((error: Error) => setMessage(error.message));
  }, []);

  if (!orders) return <p className="text-ink/70">{message || "Loading orders."}</p>;
  return (
    <div className="grid gap-4">
      {message ? <p className="text-sm text-forest">{message}</p> : null}
      {orders.length === 0 ? <p>No orders yet.</p> : null}
      {orders.map((order) => (
        <article key={order.id} className="border border-beige bg-white p-5">
          <h2 className="font-display text-2xl text-forest">{order.orderNumber}</h2>
          <p className="mt-1 text-sm capitalize text-ink/70">{statusLabel(order.fulfillmentStatus)} · {paymentLabels[order.paymentMethod ?? ""] ?? order.paymentMethod} · {statusLabel(order.paymentStatus)} · ₹{order.total}</p>
          <p className="mt-1 text-sm text-ink/60">{when(order.createdAt)}</p>
          <Link href={`/account/orders/${order.id}`} className="mt-4 inline-flex text-sm text-gold">View details</Link>
        </article>
      ))}
    </div>
  );
}

const cancellable = ["pending", "confirmed", "processing"];

export function OrderDetail({ id }: { id: string }) {
  const [order, setOrder] = useState<OrderDetailData | null>(null);
  const [message, setMessage] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    api<OrderDetailData>(`/api/v1/customer/orders/${id}`).then(setOrder).catch((error: Error) => setMessage(error.message));
  }, [id]);

  async function cancel() {
    if (!order) return;
    const next = await api<OrderDetailData>(`/api/v1/customer/orders/${order.id}/cancel`, { method: "POST" });
    setOrder({ ...order, ...next });
  }

  async function again() {
    if (!order) return;
    await api(`/api/v1/customer/orders/${order.id}/reorder`, { method: "POST" });
    window.location.href = "/cart";
  }

  if (!order) return <p className="mt-8 text-ink/70">{message || "Loading this order."}</p>;
  const address = order.shippingAddress;
  const history = [...(order.history ?? [])].reverse();
  return (
    <div className="mt-8 grid gap-4">
      <article className="border border-beige bg-white p-6">
        <p className="text-[0.72rem] uppercase tracking-[0.16em] text-gold">{when(order.createdAt)}</p>
        <h2 className="mt-2 font-display text-4xl text-forest">{order.orderNumber}</h2>
        <p className="mt-3 text-sm capitalize text-ink/70">{statusLabel(order.fulfillmentStatus)} · {paymentLabels[order.paymentMethod ?? ""] ?? order.paymentMethod} · {statusLabel(order.paymentStatus)}</p>
        <div className="mt-5 grid gap-3">
          {order.items.map((item, index) => (
            <div key={`${item.name}-${index}`} className="flex gap-3 border-t border-beige pt-3">
              {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-16 w-14 object-cover" /> : null}
              <div className="min-w-0 flex-1">
                <p className="text-forest">{item.name}</p>
                <p className="text-sm text-ink/60">{item.variantLabel ? `${item.variantLabel} · ` : ""}Qty {item.quantity}</p>
              </div>
              <p className="text-forest">₹{item.lineTotal}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-1 text-sm text-ink/75">
          <p>Subtotal ₹{order.subtotal}</p>
          {order.discount ? <p>Discount ₹{order.discount}</p> : null}
          <p>Shipping ₹{order.shipping}</p>
          <p className="font-display text-2xl text-forest">Total ₹{order.total}</p>
        </div>
        <InvoiceActions id={order.id} />
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={() => void again().catch((error: Error) => setMessage(error.message))} className="border border-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Order again</button>
          {cancellable.includes(order.fulfillmentStatus) ? (
            <button type="button" onClick={() => setConfirmCancel(true)} className="border border-beige px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Cancel order</button>
          ) : null}
        </div>
        {message ? <p className="mt-3 text-sm text-forest">{message}</p> : null}
        <ConfirmDialog
          open={confirmCancel}
          title="Cancel this order?"
          text="This can be done until the order is packed. After that, the order stays with the warehouse."
          confirmLabel="Cancel order"
          onClose={() => setConfirmCancel(false)}
          onConfirm={() => { setConfirmCancel(false); void cancel().catch((error: Error) => setMessage(error.message)); }}
        />
      </article>
      <div className="grid gap-4 sm:grid-cols-2">
        <article className="border border-beige bg-white p-6">
          <h2 className="font-display text-2xl text-forest">Delivery address</h2>
          {address ? <p className="mt-3 text-sm text-ink/75">{address.fullName}<span className="block">{address.line1}</span><span className="block">{address.city}, {address.state} {address.postalCode}</span><span className="block">{address.phone}</span></p> : <p className="mt-3 text-sm text-ink/70">No address on this order.</p>}
          {order.customerNote ? <p className="mt-3 text-sm text-ink/70">Note: {order.customerNote}</p> : null}
        </article>
        <article className="border border-beige bg-white p-6">
          <h2 className="font-display text-2xl text-forest">Courier</h2>
          {order.shipment?.courierName ? (
            <div className="mt-3 text-sm text-ink/75">
              <p>{order.shipment.courierName}</p>
              {order.shipment.trackingNumber ? <p className="mt-1">Tracking number {order.shipment.trackingNumber}</p> : <p className="mt-1">Tracking number will be added when the parcel is booked.</p>}
              {order.shipment.dispatchedAt ? <p className="mt-1">Dispatched {when(order.shipment.dispatchedAt)}</p> : null}
              {order.shipment.trackingUrl ? <a href={order.shipment.trackingUrl} className="mt-3 inline-flex text-gold" target="_blank" rel="noreferrer">Track shipment</a> : null}
            </div>
          ) : <p className="mt-3 text-sm text-ink/70">Courier details appear after this order is dispatched.</p>}
        </article>
      </div>
      {order.fulfillmentStatus === "delivered" ? (
        <article className="border border-beige bg-white p-6">
          <h2 className="font-display text-2xl text-forest">Reviews</h2>
          <p className="mt-2 text-sm text-ink/70">This order is complete. Share a written note, a photo, or a short video for each product.</p>
          <div className="mt-5 grid gap-4">
            {Array.from(new Map(order.items.filter((item) => item.productId).map((item) => [item.productId, item])).values()).map((item) => (
              <OrderReviewForm
                key={item.productId}
                orderId={order.id}
                productId={item.productId || ""}
                productName={item.name}
                status={order.reviews?.find((review) => review.productId === item.productId)?.status}
              />
            ))}
          </div>
        </article>
      ) : null}
      <article className="border border-beige bg-white p-6">
        <h2 className="font-display text-2xl text-forest">Timeline</h2>
        <ol className="mt-4 grid gap-4">
          {history.map((entry, index) => (
            <li key={`${entry.to}-${index}`} className="grid grid-cols-[0.75rem_1fr] gap-3">
              <span className={`mt-1 h-3 w-3 rounded-full ${index === 0 ? "bg-gold" : "bg-beige"}`} />
              <div>
                <p className="capitalize text-forest">{statusLabel(entry.to)}</p>
                <p className="text-sm text-ink/60">{[when(entry.at), entry.remarks].filter(Boolean).join(" · ")}</p>
              </div>
            </li>
          ))}
          {history.length === 0 ? <li className="text-sm text-ink/70">No updates yet.</li> : null}
        </ol>
      </article>
    </div>
  );
}
