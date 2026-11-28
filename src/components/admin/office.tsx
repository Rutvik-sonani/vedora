"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/browser-api";
import { AddButton, Dialog, EditButton, Empty, Field, Notice, Primary, SortTh, Table, Td, Th, Toolbar, control, day, errorText, matches, refresh, sortRows, useSort, words } from "./ui";


type Summary = {
  revenue: number;
  orders: number;
  pendingOrders: number;
  deliveredOrders: number;
  customers: number;
  products: number;
  lowStock: number;
  newInquiries: number;
  pendingReviews: number;
  recentOrders?: { id: string; orderNumber: string; total: number; fulfillmentStatus: string }[];
  lowStockProducts?: { id: string; name: string; sku: string; availability: string; stockQuantity: number }[];
  recentReviews?: { id: string; rating: number; body: string; product?: string; customer?: string }[];
};

export function DashboardPanel({ onOpen }: { onOpen: (section: string) => void }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => { api<Summary>("/api/v1/admin/dashboard", {}, refresh).then(setSummary).catch((error: Error) => setMessage(error.message)); }, []);
  if (message) return <Notice>{message}</Notice>;
  if (!summary) return <p className="text-sm text-ink/70">Loading the dashboard.</p>;
  const cards: [string, number, string][] = [
    ["Revenue", summary.revenue, "reports"],
    ["Orders", summary.orders, "orders"],
    ["Pending", summary.pendingOrders, "orders"],
    ["Delivered", summary.deliveredOrders, "orders"],
    ["Customers", summary.customers, "customers"],
    ["Products", summary.products, "products"],
    ["Low stock", summary.lowStock, "inventory"],
    ["Inquiries", summary.newInquiries, "inquiries"],
    ["Reviews", summary.pendingReviews, "reviews"],
  ];
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value, section]) => (
          <button key={label} type="button" onClick={() => onOpen(section)} className="border border-beige bg-white p-4 text-left">
            <p className="text-[0.68rem] uppercase tracking-[0.14em] text-gold">{label}</p>
            <p className="mt-1 font-display text-2xl text-forest">{value}</p>
          </button>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <article className="border border-beige bg-white p-4">
          <h2 className="font-display text-xl text-forest">Newest orders</h2>
          {(summary.recentOrders ?? []).length === 0 ? <p className="mt-3 text-sm text-ink/70">No orders yet.</p> : (
            <ul className="mt-3 space-y-2 text-sm">
              {(summary.recentOrders ?? []).map((order) => <li key={order.id} className="text-forest">{order.orderNumber}<span className="block capitalize text-ink/60">{words(order.fulfillmentStatus)} · ₹{order.total}</span></li>)}
            </ul>
          )}
        </article>
        <article className="border border-beige bg-white p-4">
          <h2 className="font-display text-xl text-forest">Low stock</h2>
          {(summary.lowStockProducts ?? []).length === 0 ? <p className="mt-3 text-sm text-ink/70">No low-stock products.</p> : (
            <ul className="mt-3 space-y-2 text-sm">
              {(summary.lowStockProducts ?? []).map((product) => <li key={product.id} className="text-forest">{product.name}<span className="block text-ink/60">{product.sku} · {product.stockQuantity}</span></li>)}
            </ul>
          )}
        </article>
        <article className="border border-beige bg-white p-4">
          <h2 className="font-display text-xl text-forest">Reviews waiting</h2>
          {(summary.recentReviews ?? []).length === 0 ? <p className="mt-3 text-sm text-ink/70">No reviews waiting for approval.</p> : (
            <ul className="mt-3 space-y-2 text-sm">
              {(summary.recentReviews ?? []).map((review) => <li key={review.id} className="text-forest">{review.product || "Product"} · {review.rating}/5<span className="block text-ink/60">{review.customer || "Customer"}</span></li>)}
            </ul>
          )}
        </article>
      </div>
    </div>
  );
}

type Inquiry = { _id: string; fullName: string; email: string; phone: string; message: string; inquiryType: string; status: string; internalNotes?: string; followUpOn?: string | null };
const inquiryStatuses = ["new", "contacted", "in_discussion", "quotation_sent", "converted", "closed", "not_interested"];

export function InquiriesPanel() {
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [row, setRow] = useState<Inquiry | null>(null);
  const [message, setMessage] = useState("");
  const { sort, toggle } = useSort();
  useEffect(() => { api<Inquiry[]>("/api/v1/admin/inquiries", {}, refresh).then(setRows).catch((error: Error) => setMessage(error.message)); }, []);
  const visible = sortRows(rows.filter((item) => (status === "all" || item.status === status) && matches(query, [item.fullName, item.email, item.phone, item.message, item.inquiryType])), sort, (item, key) => {
    if (key === "type") return item.inquiryType;
    if (key === "contact") return item.email;
    if (key === "status") return item.status;
    return item.fullName;
  });

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, email, or message" className={control} /></Field>
        <Field label="Status">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
            <option value="all">All inquiries</option>
            {inquiryStatuses.map((item) => <option key={item} value={item}>{words(item)}</option>)}
          </select>
        </Field>
      </Toolbar>
      <p className="mb-2 text-xs text-ink/60">{visible.length} shown</p>
      {visible.length === 0 ? <Empty>No inquiries match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Name" column="name" sort={sort} onSort={toggle} /><SortTh label="Type" column="type" sort={sort} onSort={toggle} /><SortTh label="Contact" column="contact" sort={sort} onSort={toggle} /><SortTh label="Status" column="status" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item._id}>
                <Td className="text-forest">{item.fullName}</Td>
                <Td className="capitalize">{words(item.inquiryType)}</Td>
                <Td><span className="block">{item.email}</span><span className="text-xs text-ink/55">{item.phone}</span></Td>
                <Td className="capitalize">{words(item.status)}</Td>
                <Td><EditButton label="Open inquiry" onClick={() => setRow(item)} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <InquiryDialog row={row} onClose={() => setRow(null)} onSaved={async (next) => {
        setRows((current) => current.map((item) => item._id === next._id ? next : item));
        setRow(null);
        setMessage("Inquiry saved.");
      }} onError={setMessage} />
    </section>
  );
}

function InquiryDialog({ row, onClose, onSaved, onError }: { row: Inquiry | null; onClose: () => void; onSaved: (row: Inquiry) => Promise<void>; onError: (value: string) => void }) {
  const [status, setStatus] = useState("new");
  const [internalNotes, setInternalNotes] = useState("");
  const [followUpOn, setFollowUpOn] = useState("");
  useEffect(() => { if (row) { setStatus(row.status); setInternalNotes(row.internalNotes ?? ""); setFollowUpOn(day(row.followUpOn)); } }, [row]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!row) return;
    try {
      await api(`/api/v1/admin/inquiries/${row._id}`, { method: "PATCH", body: JSON.stringify({ status, internalNotes, followUpOn }) }, refresh);
      await onSaved({ ...row, status, internalNotes, followUpOn });
    } catch (error) {
      onError(errorText(error));
    }
  }

  return (
    <Dialog open={Boolean(row)} title={row?.fullName || "Inquiry"} onClose={onClose}>
      {row ? <p className="mb-3 text-sm text-ink/75">{words(row.inquiryType)} · {row.email} · {row.phone}</p> : null}
      {row ? <p className="mb-4 text-sm">{row.message}</p> : null}
      <form onSubmit={(event) => void save(event)} className="grid gap-3">
        <Field label="Status">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
            {inquiryStatuses.map((item) => <option key={item} value={item}>{words(item)}</option>)}
          </select>
        </Field>
        <Field label="Follow up"><input type="date" value={followUpOn} onChange={(event) => setFollowUpOn(event.target.value)} className={control} /></Field>
        <Field label="Internal notes"><textarea maxLength={1000} value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} className={control} rows={3} /></Field>
        <Primary type="submit">Save inquiry</Primary>
      </form>
    </Dialog>
  );
}

type Faq = { _id: string; question: string; answer: string; displayOrder?: number; active?: boolean };
const emptyFaq = { question: "", answer: "", displayOrder: "0", active: true };

export function QuestionsPanel() {
  const [rows, setRows] = useState<Faq[]>([]);
  const [query, setQuery] = useState("");
  const [state, setState] = useState("all");
  const [form, setForm] = useState(emptyFaq);
  const [editing, setEditing] = useState("");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const { sort, toggle } = useSort();
  async function load() { setRows(await api<Faq[]>("/api/v1/admin/faqs", {}, refresh)); }
  useEffect(() => { load().catch((error: Error) => setMessage(error.message)); }, []);
  const visible = sortRows(rows.filter((item) => (state === "all" || (state === "published" ? item.active : !item.active)) && matches(query, [item.question, item.answer])), sort, (item, key) => key === "state" ? (item.active ? "published" : "hidden") : item.question);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (form.question.trim().length < 8 || form.answer.trim().length < 8) { setMessage("Enter a question and an answer."); return; }
    try {
      const body = { ...form, displayOrder: Number(form.displayOrder) };
      if (editing) await api(`/api/v1/admin/faqs/${editing}`, { method: "PATCH", body: JSON.stringify(body) }, refresh);
      else await api("/api/v1/admin/faqs", { method: "POST", body: JSON.stringify(body) }, refresh);
      setOpen(false);
      setMessage("Question saved.");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Question or answer" className={control} /></Field>
        <Field label="State">
          <select value={state} onChange={(event) => setState(event.target.value)} className={control}>
            <option value="all">All questions</option>
            <option value="published">Published</option>
            <option value="hidden">Hidden</option>
          </select>
        </Field>
        <AddButton label="Add question" onClick={() => { setEditing(""); setForm(emptyFaq); setOpen(true); }} />
      </Toolbar>
      {visible.length === 0 ? <Empty>No questions match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Question" column="question" sort={sort} onSort={toggle} /><SortTh label="State" column="state" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item._id}>
                <Td className="text-forest">{item.question}</Td>
                <Td>{item.active ? "Published" : "Hidden"}</Td>
                <Td><EditButton onClick={() => { setEditing(item._id); setForm({ question: item.question, answer: item.answer, displayOrder: String(item.displayOrder ?? 0), active: Boolean(item.active) }); setOpen(true); }} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Dialog open={open} title={editing ? "Edit question" : "Add question"} onClose={() => setOpen(false)}>
        <form onSubmit={(event) => void save(event)} className="grid gap-3">
          <Field label="Question"><input required minLength={8} value={form.question} onChange={(event) => setForm({ ...form, question: event.target.value })} className={control} /></Field>
          <Field label="Answer"><textarea required minLength={8} value={form.answer} onChange={(event) => setForm({ ...form, answer: event.target.value })} className={control} rows={4} /></Field>
          <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Published</label>
          <Primary type="submit">Save question</Primary>
        </form>
      </Dialog>
    </section>
  );
}

export function ShippingPanel() {
  const [shipping, setShipping] = useState({ flat: "0", freeAbove: "" });
  const [cod, setCod] = useState({ enabled: true, minimum: "0", maximum: "", fee: "0", postalCodes: "" });
  const [gstin, setGstin] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    api<{ key: string; value: Record<string, unknown> }[]>("/api/v1/admin/settings", {}, refresh).then((rows) => {
      const ship = rows.find((row) => row.key === "shipping")?.value;
      const cash = rows.find((row) => row.key === "cod")?.value;
      if (ship) setShipping({ flat: String(ship.flat ?? 0), freeAbove: ship.freeAbove == null ? "" : String(ship.freeAbove) });
      if (cash) setCod({ enabled: cash.enabled !== false, minimum: String(cash.minimum ?? 0), maximum: cash.maximum == null ? "" : String(cash.maximum), fee: String(cash.fee ?? 0), postalCodes: Array.isArray(cash.postalCodes) ? cash.postalCodes.join(", ") : "" });
      const registration = rows.find((row) => row.key === "company")?.value;
      if (registration) setGstin(String(registration.gstin ?? ""));
    }).catch((error: Error) => setMessage(error.message));
  }, []);

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={(event) => { event.preventDefault(); void api("/api/v1/admin/settings/shipping", { method: "PUT", body: JSON.stringify({ flat: Number(shipping.flat), freeAbove: shipping.freeAbove === "" ? null : Number(shipping.freeAbove) }) }, refresh).then(() => setMessage("Shipping saved.")).catch((error) => setMessage(errorText(error))); }} className="border border-beige bg-white p-4">
          <h2 className="font-display text-xl text-forest">Shipping</h2>
          <Field label="Flat shipping"><input required type="number" min="0" value={shipping.flat} onChange={(event) => setShipping({ ...shipping, flat: event.target.value })} className={control} /></Field>
          <Field label="Free above"><input type="number" min="0" value={shipping.freeAbove} onChange={(event) => setShipping({ ...shipping, freeAbove: event.target.value })} className={control} /></Field>
          <div className="mt-4"><Primary type="submit">Save shipping</Primary></div>
        </form>
        <form onSubmit={(event) => { event.preventDefault(); void api("/api/v1/admin/settings/cod", { method: "PUT", body: JSON.stringify({ ...cod, minimum: Number(cod.minimum), maximum: cod.maximum === "" ? null : Number(cod.maximum), fee: Number(cod.fee) }) }, refresh).then(() => setMessage("Cash on delivery saved.")).catch((error) => setMessage(errorText(error))); }} className="border border-beige bg-white p-4">
          <h2 className="font-display text-xl text-forest">Cash on delivery</h2>
          <label className="mt-3 flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={cod.enabled} onChange={(event) => setCod({ ...cod, enabled: event.target.checked })} /> Available</label>
          <Field label="Minimum order"><input required type="number" min="0" value={cod.minimum} onChange={(event) => setCod({ ...cod, minimum: event.target.value })} className={control} /></Field>
          <Field label="Maximum order"><input type="number" min="0" value={cod.maximum} onChange={(event) => setCod({ ...cod, maximum: event.target.value })} className={control} /></Field>
          <Field label="Fee"><input required type="number" min="0" value={cod.fee} onChange={(event) => setCod({ ...cod, fee: event.target.value })} className={control} /></Field>
          <Field label="Limit to PIN codes"><input value={cod.postalCodes} placeholder="394107, 395001" onChange={(event) => setCod({ ...cod, postalCodes: event.target.value })} className={control} /></Field>
          <div className="mt-4"><Primary type="submit">Save cash on delivery</Primary></div>
        </form>
        <form onSubmit={(event) => { event.preventDefault(); void api("/api/v1/admin/settings/company", { method: "PUT", body: JSON.stringify({ gstin }) }, refresh).then(() => setMessage("GSTIN saved.")).catch((error) => setMessage(errorText(error))); }} className="border border-beige bg-white p-4 lg:col-span-2">
          <h2 className="font-display text-xl text-forest">GSTIN</h2>
          <p className="mt-2 text-sm text-ink/70">Leave this empty until the company confirms the registration number. Invoices print “to be confirmed” until a 15-character GSTIN is saved.</p>
          <Field label="GSTIN"><input value={gstin} maxLength={15} onChange={(event) => setGstin(event.target.value.toUpperCase())} className={control} /></Field>
          <div className="mt-4"><Primary type="submit">Save GSTIN</Primary></div>
        </form>
      </div>
    </section>
  );
}

type Report = { revenue: number; orders: number; newCustomers: number; lowStock: number; ordersByStatus: Record<string, number>; topProducts: { name: string; quantity: number; revenue: number }[] };

export function ReportsPanel() {
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<Report | null>(null);
  const [message, setMessage] = useState("");
  const statusSort = useSort();
  const productSort = useSort();

  async function load(event?: FormEvent) {
    event?.preventDefault();
    if (from > to) { setMessage("The start date must be before the end date."); return; }
    setReport(await api<Report>(`/api/v1/admin/dashboard?from=${from}&to=${to}T23:59:59.999Z`, {}, refresh));
    setMessage("");
  }
  useEffect(() => { void load().catch((error: Error) => setMessage(error.message)); }, []);

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <form onSubmit={(event) => void load(event).catch((error) => setMessage(errorText(error)))}>
        <Toolbar>
          <Field label="From"><input type="date" required value={from} onChange={(event) => setFrom(event.target.value)} className={control} /></Field>
          <Field label="To"><input type="date" required value={to} onChange={(event) => setTo(event.target.value)} className={control} /></Field>
          <Primary type="submit">Show report</Primary>
        </Toolbar>
      </form>
      {report ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[["Revenue", report.revenue], ["Orders", report.orders], ["New customers", report.newCustomers], ["Low stock", report.lowStock]].map(([label, value]) => (
              <article key={String(label)} className="border border-beige bg-white p-4">
                <p className="text-[0.68rem] uppercase tracking-[0.14em] text-gold">{label}</p>
                <p className="mt-1 font-display text-2xl text-forest">{String(value)}</p>
              </article>
            ))}
          </div>
          <Table>
            <thead><tr><SortTh label="Status" column="status" sort={statusSort.sort} onSort={statusSort.toggle} /><SortTh label="Orders" column="orders" sort={statusSort.sort} onSort={statusSort.toggle} /></tr></thead>
            <tbody>
              {Object.keys(report.ordersByStatus).length === 0 ? <tr><Td>No orders in this period.</Td><Td> </Td></tr> : sortRows(Object.entries(report.ordersByStatus), statusSort.sort, ([status, count], key) => key === "orders" ? count : status).map(([status, count]) => (
                <tr key={status}><Td className="capitalize">{words(status)}</Td><Td>{count}</Td></tr>
              ))}
            </tbody>
          </Table>
          <Table>
            <thead><tr><SortTh label="Product" column="name" sort={productSort.sort} onSort={productSort.toggle} /><SortTh label="Quantity" column="quantity" sort={productSort.sort} onSort={productSort.toggle} /><SortTh label="Revenue" column="revenue" sort={productSort.sort} onSort={productSort.toggle} /></tr></thead>
            <tbody>
              {report.topProducts.length === 0 ? <tr><Td>No product sales in this period.</Td><Td> </Td><Td> </Td></tr> : sortRows(report.topProducts, productSort.sort, (item, key) => key === "quantity" ? item.quantity : key === "revenue" ? item.revenue : item.name).map((item) => (
                <tr key={item.name}><Td className="text-forest">{item.name}</Td><Td>{item.quantity}</Td><Td>₹{item.revenue}</Td></tr>
              ))}
            </tbody>
          </Table>
        </div>
      ) : null}
    </section>
  );
}

type StaffPerson = { id: string; name: string; email: string; status: string; role?: { slug?: string; name?: string } };

export function StaffPanel() {
  const [roles, setRoles] = useState<{ slug: string; name: string }[]>([]);
  const [staff, setStaff] = useState<StaffPerson[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [role, setRole] = useState("all");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "admin", status: "active" });
  const [editing, setEditing] = useState("");
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const { sort, toggle } = useSort();

  async function load() {
    const data = await api<{ roles: { slug: string; name: string }[]; staff: StaffPerson[] }>("/api/v1/admin/roles", {}, refresh);
    setRoles(data.roles);
    setStaff(data.staff);
  }
  useEffect(() => { load().catch((error: Error) => setMessage(error.message)); }, []);
  const rows = sortRows(staff.filter((person) => (status === "all" || person.status === status) && (role === "all" || person.role?.slug === role) && matches(query, [person.name, person.email, person.role?.name])), sort, (person, key) => {
    if (key === "email") return person.email;
    if (key === "role") return person.role?.name || person.role?.slug || "";
    if (key === "status") return person.status;
    return person.name;
  });

  async function save(event: FormEvent) {
    event.preventDefault();
    if (form.name.trim().length < 2) { setMessage("Enter the staff name."); return; }
    if (!editing && form.password.length < 8) { setMessage("Enter a password of at least 8 characters."); return; }
    try {
      const path = editing ? `/api/v1/admin/staff/${editing}` : "/api/v1/admin/staff";
      await api(path, { method: editing ? "PATCH" : "POST", body: JSON.stringify(form) }, refresh);
      setOpen(false);
      setMessage("Staff saved.");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or email" className={control} /></Field>
        <Field label="Role">
          <select value={role} onChange={(event) => setRole(event.target.value)} className={control}>
            <option value="all">All roles</option>
            {roles.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
            <option value="all">All accounts</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
        <AddButton label="Add staff" onClick={() => { setEditing(""); setForm({ name: "", email: "", password: "", role: roles[0]?.slug ?? "admin", status: "active" }); setOpen(true); }} />
      </Toolbar>
      {rows.length === 0 ? <Empty>No staff match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Name" column="name" sort={sort} onSort={toggle} /><SortTh label="Email" column="email" sort={sort} onSort={toggle} /><SortTh label="Role" column="role" sort={sort} onSort={toggle} /><SortTh label="Status" column="status" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {rows.map((person) => (
              <tr key={person.id}>
                <Td className="text-forest">{person.name}</Td>
                <Td>{person.email}</Td>
                <Td>{person.role?.name || person.role?.slug || "—"}</Td>
                <Td className="capitalize">{person.status}</Td>
                <Td><EditButton onClick={() => { setEditing(person.id); setForm({ name: person.name, email: person.email, password: "", role: person.role?.slug ?? "admin", status: person.status }); setOpen(true); }} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Dialog open={open} title={editing ? "Edit staff" : "Add staff"} onClose={() => setOpen(false)}>
        <form onSubmit={(event) => void save(event)} className="grid gap-3">
          <Field label="Name"><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={control} /></Field>
          <Field label="Email"><input required type="email" value={form.email} disabled={Boolean(editing)} onChange={(event) => setForm({ ...form, email: event.target.value })} className={control} /></Field>
          <Field label="Password"><input type="password" required={!editing} minLength={editing ? undefined : 8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className={control} /></Field>
          <p className="text-sm text-ink/70">{editing ? "Leave the password empty to keep the current one." : "Use at least 8 characters."}</p>
          <Field label="Role"><select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className={control}>{roles.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></Field>
          <Field label="Status"><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className={control}><option value="active">Active</option><option value="inactive">Inactive</option></select></Field>
          <Primary type="submit">Save staff</Primary>
        </form>
      </Dialog>
    </section>
  );
}
