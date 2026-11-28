"use client";

import { FormEvent, useEffect, useState } from "react";
import { ORDER_STATUSES, ORDER_TRANSITIONS, PAYMENT_STATUSES, type OrderStatus } from "../../../shared/order-lifecycle";
import { api } from "@/lib/browser-api";
import { ConfirmDialog } from "../ConfirmDialog";
import { AddButton, DeleteButton, Dialog, EditButton, Empty, Field, Notice, Primary, SortTh, Table, Td, Th, Toolbar, control, day, errorText, matches, refresh, rupee, sortRows, useSort, words } from "./ui";

type AdminOrder = {
  _id: string;
  orderNumber: string;
  total: number;
  fulfillmentStatus: string;
  paymentStatus: string;
  paymentMethod?: string;
  customer?: { fullName?: string; phone?: string };
};

export function OrdersPanel() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [payment, setPayment] = useState("all");
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [message, setMessage] = useState("");
  const { sort, toggle } = useSort();

  async function load() {
    setOrders(await api<AdminOrder[]>("/api/v1/admin/orders", {}, refresh));
  }
  useEffect(() => { load().catch((error: Error) => setMessage(error.message)); }, []);

  const rows = sortRows(orders.filter((item) => (status === "all" || item.fulfillmentStatus === status) && (payment === "all" || item.paymentStatus === payment) && matches(query, [item.orderNumber, item.customer?.fullName, item.customer?.phone, item.paymentMethod])), sort, (item, key) => {
    if (key === "customer") return item.customer?.fullName ?? "";
    if (key === "payment") return item.paymentStatus;
    if (key === "status") return item.fulfillmentStatus;
    if (key === "total") return item.total;
    return item.orderNumber;
  });

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Order, name, or phone" className={control} /></Field>
        <Field label="Fulfilment">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
            <option value="all">All statuses</option>
            {ORDER_STATUSES.map((item) => <option key={item} value={item}>{words(item)}</option>)}
          </select>
        </Field>
        <Field label="Payment">
          <select value={payment} onChange={(event) => setPayment(event.target.value)} className={control}>
            <option value="all">All payments</option>
            {PAYMENT_STATUSES.map((item) => <option key={item} value={item}>{words(item)}</option>)}
          </select>
        </Field>
      </Toolbar>
      <p className="mb-2 text-xs text-ink/60">{rows.length} shown</p>
      {rows.length === 0 ? <Empty>No orders match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Order" column="order" sort={sort} onSort={toggle} /><SortTh label="Customer" column="customer" sort={sort} onSort={toggle} /><SortTh label="Payment" column="payment" sort={sort} onSort={toggle} /><SortTh label="Status" column="status" sort={sort} onSort={toggle} /><SortTh label="Total" column="total" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item._id}>
                <Td className="text-forest">{item.orderNumber}</Td>
                <Td><span className="block">{item.customer?.fullName || "Customer"}</span><span className="text-xs text-ink/55">{item.customer?.phone || "—"}</span></Td>
                <Td className="capitalize">{words(item.paymentMethod)} · {words(item.paymentStatus)}</Td>
                <Td className="capitalize">{words(item.fulfillmentStatus)}</Td>
                <Td>{rupee(item.total)}</Td>
                <Td><EditButton label="Update order" onClick={() => setOrder(item)} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <OrderDialog order={order} onClose={() => setOrder(null)} onSaved={async () => { setOrder(null); setMessage("Order updated."); await load(); }} onError={setMessage} />
    </section>
  );
}

function OrderDialog({ order, onClose, onSaved, onError }: { order: AdminOrder | null; onClose: () => void; onSaved: () => Promise<void>; onError: (value: string) => void }) {
  const choices = order ? ORDER_TRANSITIONS[order.fulfillmentStatus as OrderStatus] ?? [] : [];
  const [form, setForm] = useState({ status: "", remarks: "", courierName: "", trackingNumber: "", trackingUrl: "" });
  useEffect(() => {
    if (!order) return;
    const next = ORDER_TRANSITIONS[order.fulfillmentStatus as OrderStatus] ?? [];
    setForm({ status: next[0] ?? order.fulfillmentStatus, remarks: "", courierName: "", trackingNumber: "", trackingUrl: "" });
  }, [order]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!order) return;
    if (!choices.includes(form.status as OrderStatus)) { onError("That status change is not allowed."); return; }
    if (["dispatched", "shipped", "out_for_delivery"].includes(form.status) && form.courierName.trim().length < 2) { onError("Enter the courier name."); return; }
    try {
      await api(`/api/v1/admin/orders/${order._id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: form.status, remarks: form.remarks, shipment: { courierName: form.courierName, trackingNumber: form.trackingNumber, trackingUrl: form.trackingUrl } }),
      }, refresh);
      await onSaved();
    } catch (error) {
      onError(errorText(error));
    }
  }

  return (
    <Dialog open={Boolean(order)} title={order ? order.orderNumber : "Order"} onClose={onClose}>
      {order ? <p className="mb-3 text-sm text-ink/70">{order.customer?.fullName || "Customer"} · {order.customer?.phone || "No phone"} · {rupee(order.total)} · {words(order.fulfillmentStatus)}</p> : null}
      {choices.length === 0 ? <p className="text-sm text-ink/70">This order has no further status change.</p> : (
        <form onSubmit={(event) => void save(event)} className="grid gap-3">
          <Field label="Next status">
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className={control}>
              {choices.map((status) => <option key={status} value={status}>{words(status)}</option>)}
            </select>
          </Field>
          <Field label="Remarks"><input value={form.remarks} maxLength={300} onChange={(event) => setForm({ ...form, remarks: event.target.value })} className={control} /></Field>
          <Field label="Courier name"><input value={form.courierName} required={["dispatched", "shipped", "out_for_delivery"].includes(form.status)} onChange={(event) => setForm({ ...form, courierName: event.target.value })} className={control} /></Field>
          <Field label="Tracking number"><input value={form.trackingNumber} onChange={(event) => setForm({ ...form, trackingNumber: event.target.value })} className={control} /></Field>
          <Field label="Tracking link"><input value={form.trackingUrl} type="url" placeholder="https://" onChange={(event) => setForm({ ...form, trackingUrl: event.target.value })} className={control} /></Field>
          <Primary type="submit">Save order</Primary>
        </form>
      )}
    </Dialog>
  );
}

type CustomerRow = { id: string; fullName: string; phone: string; email: string; status: string; orders: number; spending: number; notes?: string };

export function CustomersPanel() {
  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [row, setRow] = useState<CustomerRow | null>(null);
  const [message, setMessage] = useState("");
  const { sort, toggle } = useSort();
  useEffect(() => { api<CustomerRow[]>("/api/v1/admin/customers", {}, refresh).then(setRows).catch((error: Error) => setMessage(error.message)); }, []);
  const visible = sortRows(rows.filter((item) => (status === "all" || item.status === status) && matches(query, [item.fullName, item.phone, item.email])), sort, (item, key) => {
    if (key === "contact") return item.phone;
    if (key === "orders") return item.orders;
    if (key === "spending") return item.spending;
    if (key === "status") return item.status;
    return item.fullName;
  });

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, phone, or email" className={control} /></Field>
        <Field label="Status">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
            <option value="all">All accounts</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      </Toolbar>
      <p className="mb-2 text-xs text-ink/60">{visible.length} shown</p>
      {visible.length === 0 ? <Empty>No customers match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Customer" column="name" sort={sort} onSort={toggle} /><SortTh label="Contact" column="contact" sort={sort} onSort={toggle} /><SortTh label="Orders" column="orders" sort={sort} onSort={toggle} /><SortTh label="Spending" column="spending" sort={sort} onSort={toggle} /><SortTh label="Status" column="status" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item.id}>
                <Td className="text-forest">{item.fullName || "Unnamed customer"}</Td>
                <Td><span className="block">{item.phone}</span><span className="text-xs text-ink/55">{item.email || "No email"}</span></Td>
                <Td>{item.orders}</Td>
                <Td>{rupee(item.spending)}</Td>
                <Td className="capitalize">{item.status}</Td>
                <Td><EditButton onClick={() => setRow(item)} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <CustomerDialog row={row} onClose={() => setRow(null)} onSaved={async (statusValue, notes) => {
        if (!row) return;
        setRows((current) => current.map((item) => item.id === row.id ? { ...item, status: statusValue, notes } : item));
        setRow(null);
        setMessage("Customer saved.");
      }} onError={setMessage} />
    </section>
  );
}

function CustomerDialog({ row, onClose, onSaved, onError }: { row: CustomerRow | null; onClose: () => void; onSaved: (status: string, notes: string) => Promise<void>; onError: (value: string) => void }) {
  const [status, setStatus] = useState("active");
  const [notes, setNotes] = useState("");
  useEffect(() => { if (row) { setStatus(row.status); setNotes(row.notes ?? ""); } }, [row]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!row) return;
    if (notes.length > 1000) { onError("Notes must be 1000 characters or fewer."); return; }
    try {
      await api(`/api/v1/admin/customers/${row.id}`, { method: "PATCH", body: JSON.stringify({ status, notes }) }, refresh);
      await onSaved(status, notes);
    } catch (error) {
      onError(errorText(error));
    }
  }

  return (
    <Dialog open={Boolean(row)} title={row?.fullName || "Customer"} onClose={onClose}>
      {row ? <p className="mb-3 text-sm text-ink/70">{row.phone} · {row.email || "No email"} · {row.orders} orders · {rupee(row.spending)}</p> : null}
      <form onSubmit={(event) => void save(event)} className="grid gap-3">
        <Field label="Account status">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
        <Field label="Internal notes"><textarea value={notes} maxLength={1000} onChange={(event) => setNotes(event.target.value)} className={control} rows={4} /></Field>
        <Primary type="submit">Save customer</Primary>
      </form>
    </Dialog>
  );
}

type StockProduct = { id: string; name: string; sku?: string; stockQuantity?: number; availability?: string; status?: string };

export function InventoryPanel() {
  const [products, setProducts] = useState<StockProduct[]>([]);
  const [query, setQuery] = useState("");
  const [stock, setStock] = useState("all");
  const [product, setProduct] = useState<StockProduct | null>(null);
  const [message, setMessage] = useState("");
  const { sort, toggle } = useSort();

  async function load() {
    setProducts(await api<StockProduct[]>("/api/v1/admin/products", {}, refresh));
  }
  useEffect(() => { load().catch((error: Error) => setMessage(error.message)); }, []);
  const rows = products.filter((item) => item.status !== "archived").filter((item) => {
    if (stock === "out" && (item.stockQuantity ?? 0) !== 0) return false;
    if (stock === "low" && ((item.stockQuantity ?? 0) === 0 || (item.stockQuantity ?? 0) > 5)) return false;
    return matches(query, [item.name, item.sku, item.availability]);
  });
  const sorted = sortRows(rows, sort, (item, key) => {
    if (key === "sku") return item.sku ?? "";
    if (key === "stock") return item.stockQuantity ?? 0;
    if (key === "availability") return item.availability ?? "";
    return item.name;
  });

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Product or SKU" className={control} /></Field>
        <Field label="Stock">
          <select value={stock} onChange={(event) => setStock(event.target.value)} className={control}>
            <option value="all">All stock</option>
            <option value="low">Low, 1 to 5</option>
            <option value="out">Out of stock</option>
          </select>
        </Field>
      </Toolbar>
      <p className="mb-2 text-xs text-ink/60">{sorted.length} shown</p>
      {sorted.length === 0 ? <Empty>No products match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Product" column="name" sort={sort} onSort={toggle} /><SortTh label="SKU" column="sku" sort={sort} onSort={toggle} /><SortTh label="Stock" column="stock" sort={sort} onSort={toggle} /><SortTh label="Availability" column="availability" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {sorted.map((item) => (
              <tr key={item.id}>
                <Td className="text-forest">{item.name}</Td>
                <Td>{item.sku || "—"}</Td>
                <Td>{item.stockQuantity ?? 0}</Td>
                <Td className="capitalize">{words(item.availability)}</Td>
                <Td><EditButton label="Adjust stock" onClick={() => setProduct(item)} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <InventoryDialog product={product} onClose={() => setProduct(null)} onSaved={async () => { setProduct(null); setMessage("Stock updated."); await load(); }} onError={setMessage} />
    </section>
  );
}

function InventoryDialog({ product, onClose, onSaved, onError }: { product: StockProduct | null; onClose: () => void; onSaved: () => Promise<void>; onError: (value: string) => void }) {
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  useEffect(() => { if (product) { setQuantity(""); setReason(""); } }, [product]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!product) return;
    if (!Number.isInteger(Number(quantity)) || Number(quantity) === 0) { onError("Enter a whole quantity other than zero."); return; }
    if (reason.trim().length < 3) { onError("Enter a reason."); return; }
    try {
      await api(`/api/v1/admin/inventory/${product.id}`, { method: "POST", body: JSON.stringify({ quantity: Number(quantity), reason }) }, refresh);
      await onSaved();
    } catch (error) {
      onError(errorText(error));
    }
  }

  return (
    <Dialog open={Boolean(product)} title={product ? `Adjust ${product.name}` : "Adjust stock"} onClose={onClose}>
      <p className="mb-3 text-sm text-ink/70">Current stock {product?.stockQuantity ?? 0}. Use a positive number to add stock and a negative number to remove it.</p>
      <form onSubmit={(event) => void save(event)} className="grid gap-3">
        <Field label="Quantity change"><input required type="number" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} className={control} /></Field>
        <Field label="Reason"><input required minLength={3} maxLength={160} value={reason} onChange={(event) => setReason(event.target.value)} className={control} /></Field>
        <Primary type="submit">Update stock</Primary>
      </form>
    </Dialog>
  );
}

type Named = { id: string; name: string };
type DivisionOption = { _id: string; name: string };
type RuleValue = {
  products: string[];
  divisions: string[];
  minimumCartValue: string;
  minimumQuantity: string;
  postalCodes: string;
  paymentMethods: string[];
  firstOrderOnly: boolean;
};

const emptyRules: RuleValue = {
  products: [], divisions: [], minimumCartValue: "0", minimumQuantity: "0", postalCodes: "", paymentMethods: [], firstOrderOnly: false,
};

function idValues(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (typeof item === "string" ? item : String((item as { _id?: string })._id ?? ""))).filter(Boolean);
}

function stamp(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function uploadImage(file: File) {
  const body = new FormData();
  body.set("file", file);
  return api<{ url: string; kind?: "image" | "video" }>("/api/v1/admin/media", { method: "POST", body }, refresh);
}

function toggleMethod(methods: string[], method: string, checked: boolean) {
  return checked ? [...methods, method] : methods.filter((item) => item !== method);
}

function RuleFields({ value, products, divisions, onChange }: { value: RuleValue; products: Named[]; divisions: DivisionOption[]; onChange: (next: RuleValue) => void }) {
  return (
    <>
      <Field label="Products" className="sm:col-span-2">
        <select multiple value={value.products} onChange={(event) => onChange({ ...value, products: [...event.target.selectedOptions].map((option) => option.value) })} className={`${control} min-h-28`}>
          {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
        </select>
        <span className="mt-1 block text-xs text-ink/55">Leave this empty to include every product. Hold Command or Ctrl to choose more than one.</span>
      </Field>
      <Field label="Divisions" className="sm:col-span-2">
        <select multiple value={value.divisions} onChange={(event) => onChange({ ...value, divisions: [...event.target.selectedOptions].map((option) => option.value) })} className={`${control} min-h-20`}>
          {divisions.map((division) => <option key={division._id} value={division._id}>{division.name}</option>)}
        </select>
        <span className="mt-1 block text-xs text-ink/55">Leave this empty to include every division.</span>
      </Field>
      <Field label="Minimum order amount"><input type="number" min="0" value={value.minimumCartValue} onChange={(event) => onChange({ ...value, minimumCartValue: event.target.value })} className={control} /></Field>
      <Field label="Minimum quantity"><input type="number" min="0" step="1" value={value.minimumQuantity} onChange={(event) => onChange({ ...value, minimumQuantity: event.target.value })} className={control} /></Field>
      <Field label="Pincodes" className="sm:col-span-2">
        <input value={value.postalCodes} onChange={(event) => onChange({ ...value, postalCodes: event.target.value })} placeholder="395006, 394107" className={control} />
        <span className="mt-1 block text-xs text-ink/55">Leave this empty to allow every delivery pincode.</span>
      </Field>
      <div className="grid gap-2 text-sm text-forest sm:col-span-2">
        <p>Payment method</p>
        <label className="flex items-center gap-2"><input type="checkbox" checked={value.paymentMethods.includes("cod")} onChange={(event) => onChange({ ...value, paymentMethods: toggleMethod(value.paymentMethods, "cod", event.target.checked) })} /> Cash on delivery</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={value.paymentMethods.includes("online")} onChange={(event) => onChange({ ...value, paymentMethods: toggleMethod(value.paymentMethods, "online", event.target.checked) })} /> Online payment</label>
        <span className="text-xs text-ink/55">Leave both clear to allow either method.</span>
      </div>
      <label className="flex items-center gap-2 text-sm text-forest sm:col-span-2"><input type="checkbox" checked={value.firstOrderOnly} onChange={(event) => onChange({ ...value, firstOrderOnly: event.target.checked })} /> First order only</label>
    </>
  );
}

type Coupon = {
  _id: string;
  code: string;
  description?: string;
  discountType: string;
  discountValue: number;
  maximumDiscount?: number | null;
  minimumCartValue?: number;
  minimumQuantity?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit?: number | null;
  perCustomerLimit?: number;
  usedCount?: number;
  products?: unknown;
  divisions?: unknown;
  paymentMethods?: string[];
  postalCodes?: string[];
  firstOrderOnly?: boolean;
  active?: boolean;
};

const emptyCoupon = {
  code: "", description: "", discountType: "percentage", discountValue: "", maximumDiscount: "",
  startsAt: "", endsAt: "", usageLimit: "", perCustomerLimit: "1", active: false, ...emptyRules,
};

export function CouponsPanel() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [products, setProducts] = useState<Named[]>([]);
  const [divisions, setDivisions] = useState<DivisionOption[]>([]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("all");
  const [editing, setEditing] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyCoupon);
  const [message, setMessage] = useState("");

  async function load() {
    const [couponRows, productRows, divisionRows] = await Promise.all([
      api<Coupon[]>("/api/v1/admin/coupons", {}, refresh),
      api<Named[]>("/api/v1/admin/products", {}, refresh),
      api<DivisionOption[]>("/api/v1/admin/divisions", {}, refresh),
    ]);
    setCoupons(couponRows);
    setProducts(productRows);
    setDivisions(divisionRows);
  }
  useEffect(() => { load().catch((error: Error) => setMessage(error.message)); }, []);
  const { sort, toggle } = useSort();
  const rows = sortRows(coupons.filter((coupon) => (active === "all" || (active === "active" ? coupon.active : !coupon.active)) && matches(query, [coupon.code, coupon.discountType, coupon.description])), sort, (coupon, key) => {
    if (key === "type") return coupon.discountType;
    if (key === "value") return coupon.discountValue;
    if (key === "used") return coupon.usedCount ?? 0;
    if (key === "state") return coupon.active ? "active" : "inactive";
    return coupon.code;
  });

  function edit(coupon: Coupon) {
    setEditing(coupon._id);
    setForm({
      code: coupon.code, description: coupon.description ?? "", discountType: coupon.discountType, discountValue: String(coupon.discountValue),
      maximumDiscount: coupon.maximumDiscount == null ? "" : String(coupon.maximumDiscount),
      startsAt: stamp(coupon.startsAt), endsAt: stamp(coupon.endsAt), usageLimit: coupon.usageLimit == null ? "" : String(coupon.usageLimit),
      perCustomerLimit: String(coupon.perCustomerLimit ?? 1), active: Boolean(coupon.active),
      products: idValues(coupon.products), divisions: idValues(coupon.divisions),
      minimumCartValue: String(coupon.minimumCartValue ?? 0), minimumQuantity: String(coupon.minimumQuantity ?? 0),
      postalCodes: (coupon.postalCodes ?? []).join(", "), paymentMethods: coupon.paymentMethods ?? [], firstOrderOnly: Boolean(coupon.firstOrderOnly),
    });
    setOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!/^[A-Za-z0-9-]{3,24}$/.test(form.code.trim())) { setMessage("Use 3 to 24 letters, numbers, or hyphens for the code."); return; }
    if (form.discountType === "percentage" && (Number(form.discountValue) <= 0 || Number(form.discountValue) > 100)) { setMessage("Enter a percentage from 1 to 100."); return; }
    try {
      const body = { ...form, discountValue: form.discountType === "free_shipping" ? 0 : Number(form.discountValue), postalCodes: form.postalCodes.split(/[\s,]+/).filter(Boolean) };
      if (editing) await api(`/api/v1/admin/coupons/${editing}`, { method: "PATCH", body: JSON.stringify(body) }, refresh);
      else await api("/api/v1/admin/coupons", { method: "POST", body: JSON.stringify(body) }, refresh);
      setOpen(false);
      setMessage("Coupon saved.");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Code" className={control} /></Field>
        <Field label="State">
          <select value={active} onChange={(event) => setActive(event.target.value)} className={control}>
            <option value="all">All coupons</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
        <AddButton label="Add coupon" onClick={() => { setEditing(""); setForm(emptyCoupon); setOpen(true); }} />
      </Toolbar>
      <p className="mb-2 text-xs text-ink/60">{rows.length} shown</p>
      {rows.length === 0 ? <Empty>No coupons match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Code" column="code" sort={sort} onSort={toggle} /><SortTh label="Type" column="type" sort={sort} onSort={toggle} /><SortTh label="Value" column="value" sort={sort} onSort={toggle} /><SortTh label="Used" column="used" sort={sort} onSort={toggle} /><SortTh label="State" column="state" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {rows.map((coupon) => (
              <tr key={coupon._id}>
                <Td className="text-forest">{coupon.code}</Td>
                <Td className="capitalize">{words(coupon.discountType)}</Td>
                <Td>{coupon.discountType === "percentage" ? `${coupon.discountValue}%` : rupee(coupon.discountValue)}</Td>
                <Td>{coupon.usedCount ?? 0}</Td>
                <Td>{coupon.active ? "Active" : "Inactive"}</Td>
                <Td><EditButton onClick={() => edit(coupon)} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Dialog open={open} title={editing ? "Edit coupon" : "Add coupon"} onClose={() => setOpen(false)} wide>
        <form onSubmit={(event) => void save(event)} className="grid gap-3 sm:grid-cols-2">
          <Field label="Code"><input required value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} className={control} /></Field>
          <Field label="Type">
            <select value={form.discountType} onChange={(event) => setForm({ ...form, discountType: event.target.value })} className={control}>
              <option value="percentage">Percentage</option>
              <option value="fixed">Fixed amount</option>
              <option value="free_shipping">Free shipping</option>
            </select>
          </Field>
          <Field label="Discount value"><input required={form.discountType !== "free_shipping"} type="number" min="0" step="0.01" value={form.discountValue} onChange={(event) => setForm({ ...form, discountValue: event.target.value })} className={control} /></Field>
          <Field label="Maximum discount"><input type="number" min="0" value={form.maximumDiscount} onChange={(event) => setForm({ ...form, maximumDiscount: event.target.value })} className={control} /></Field>
          <Field label="Per customer"><input required type="number" min="1" value={form.perCustomerLimit} onChange={(event) => setForm({ ...form, perCustomerLimit: event.target.value })} className={control} /></Field>
          <Field label="Usage limit"><input type="number" min="1" value={form.usageLimit} onChange={(event) => setForm({ ...form, usageLimit: event.target.value })} className={control} /></Field>
          <Field label="Valid from"><input type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} className={control} /></Field>
          <Field label="Valid until"><input type="datetime-local" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} className={control} /></Field>
          <Field label="Description" className="sm:col-span-2"><textarea maxLength={280} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={control} /></Field>
          <RuleFields value={form} products={products} divisions={divisions} onChange={(next) => setForm({ ...form, ...next })} />
          <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Active</label>
          <div className="sm:col-span-2"><Primary type="submit">Save coupon</Primary></div>
        </form>
      </Dialog>
    </section>
  );
}

type Offer = {
  _id: string; title: string; slug: string; description?: string; terms?: string; offerType: string; bannerUrl?: string;
  startsAt?: string | null; endsAt?: string | null; priority?: number; status: string; coupon?: { code?: string } | null;
  products?: unknown; divisions?: unknown; minimumCartValue?: number; minimumQuantity?: number;
  paymentMethods?: string[]; postalCodes?: string[]; firstOrderOnly?: boolean;
};
type Announcement = { _id: string; message: string; ctaLabel?: string; ctaHref?: string; display?: string; displayOrder?: number; active?: boolean; startsAt?: string | null; endsAt?: string | null };
const emptyOffer = { title: "", slug: "", description: "", terms: "", offerType: "percentage", bannerUrl: "", coupon: "", startsAt: "", endsAt: "", priority: "0", status: "draft", ...emptyRules };
const emptyAnnouncement = { message: "", ctaLabel: "", ctaHref: "", display: "static", displayOrder: "0", startsAt: "", endsAt: "", active: false };

export function OffersPanel() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [products, setProducts] = useState<Named[]>([]);
  const [divisions, setDivisions] = useState<DivisionOption[]>([]);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [offer, setOffer] = useState(emptyOffer);
  const [editing, setEditing] = useState("");
  const [offerOpen, setOfferOpen] = useState(false);
  const [announcement, setAnnouncement] = useState(emptyAnnouncement);
  const [announcementId, setAnnouncementId] = useState("");
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [message, setMessage] = useState("");
  const offerSort = useSort();
  const noteSort = useSort();

  async function load() {
    const [data, productRows, divisionRows] = await Promise.all([
      api<{ offers: Offer[]; announcements: Announcement[] }>("/api/v1/admin/offers", {}, refresh),
      api<Named[]>("/api/v1/admin/products", {}, refresh),
      api<DivisionOption[]>("/api/v1/admin/divisions", {}, refresh),
    ]);
    setOffers(data.offers);
    setAnnouncements(data.announcements);
    setProducts(productRows);
    setDivisions(divisionRows);
  }
  useEffect(() => { load().catch((error: Error) => setMessage(error.message)); }, []);
  const offerRows = sortRows(offers.filter((item) => (status === "all" || item.status === status) && matches(query, [item.title, item.slug, item.offerType, item.coupon?.code])), offerSort.sort, (item, key) => {
    if (key === "type") return item.offerType;
    if (key === "coupon") return item.coupon?.code ?? "";
    if (key === "status") return item.status;
    return item.title;
  });
  const noteRows = sortRows(announcements.filter((item) => matches(query, [item.message, item.ctaLabel])), noteSort.sort, (item, key) => {
    if (key === "display") return item.display ?? "static";
    if (key === "state") return item.active ? "active" : "inactive";
    return item.message;
  });

  async function saveOffer(event: FormEvent) {
    event.preventDefault();
    if (offer.title.trim().length < 3) { setMessage("Enter an offer title."); return; }
    try {
      const bannerUrl = bannerFile ? (await uploadImage(bannerFile)).url : offer.bannerUrl;
      const path = editing ? `/api/v1/admin/offers/${editing}` : "/api/v1/admin/offers";
      await api(path, { method: editing ? "PATCH" : "POST", body: JSON.stringify({ ...offer, bannerUrl, priority: Number(offer.priority), postalCodes: offer.postalCodes.split(/[\s,]+/).filter(Boolean) }) }, refresh);
      setOfferOpen(false);
      setMessage("Offer saved.");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  async function saveAnnouncement(event: FormEvent) {
    event.preventDefault();
    if (announcement.message.trim().length < 3) { setMessage("Enter an announcement."); return; }
    try {
      const path = announcementId ? `/api/v1/admin/announcements/${announcementId}` : "/api/v1/admin/announcements";
      await api(path, { method: announcementId ? "PATCH" : "POST", body: JSON.stringify({ ...announcement, displayOrder: Number(announcement.displayOrder) }) }, refresh);
      setAnnouncementOpen(false);
      setMessage("Announcement saved.");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <section className="space-y-8">
      {message ? <Notice>{message}</Notice> : null}
      <div>
        <Toolbar>
          <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Offer or announcement" className={control} /></Field>
          <Field label="Offer status">
            <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
              <option value="all">All offers</option>
              {["draft", "scheduled", "published", "archived"].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <AddButton label="Add offer" onClick={() => { setEditing(""); setOffer(emptyOffer); setBannerFile(null); setOfferOpen(true); }} />
        </Toolbar>
        {offerRows.length === 0 ? <Empty>No offers match this search.</Empty> : (
          <Table>
            <thead><tr><SortTh label="Offer" column="title" sort={offerSort.sort} onSort={offerSort.toggle} /><SortTh label="Type" column="type" sort={offerSort.sort} onSort={offerSort.toggle} /><SortTh label="Coupon" column="coupon" sort={offerSort.sort} onSort={offerSort.toggle} /><SortTh label="Status" column="status" sort={offerSort.sort} onSort={offerSort.toggle} /><Th> </Th></tr></thead>
            <tbody>
              {offerRows.map((item) => (
                <tr key={item._id}>
                  <Td><span className="block text-forest">{item.title}</span><span className="text-xs text-ink/55">{item.slug}</span></Td>
                  <Td className="capitalize">{words(item.offerType)}</Td>
                  <Td>{item.coupon?.code || "—"}</Td>
                  <Td className="capitalize">{item.status}</Td>
                  <Td><EditButton onClick={() => { setEditing(item._id); setBannerFile(null); setOffer({ title: item.title, slug: item.slug, description: item.description ?? "", terms: item.terms ?? "", offerType: item.offerType, bannerUrl: item.bannerUrl ?? "", coupon: item.coupon?.code ?? "", startsAt: stamp(item.startsAt), endsAt: stamp(item.endsAt), priority: String(item.priority ?? 0), status: item.status, products: idValues(item.products), divisions: idValues(item.divisions), minimumCartValue: String(item.minimumCartValue ?? 0), minimumQuantity: String(item.minimumQuantity ?? 0), postalCodes: (item.postalCodes ?? []).join(", "), paymentMethods: item.paymentMethods ?? [], firstOrderOnly: Boolean(item.firstOrderOnly) }); setOfferOpen(true); }} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl text-forest">Announcements</h2>
          <AddButton label="Add announcement" onClick={() => { setAnnouncementId(""); setAnnouncement(emptyAnnouncement); setAnnouncementOpen(true); }} />
        </div>
        {noteRows.length === 0 ? <Empty>No announcements match this search.</Empty> : (
          <Table>
            <thead><tr><SortTh label="Message" column="message" sort={noteSort.sort} onSort={noteSort.toggle} /><SortTh label="Display" column="display" sort={noteSort.sort} onSort={noteSort.toggle} /><SortTh label="State" column="state" sort={noteSort.sort} onSort={noteSort.toggle} /><Th> </Th></tr></thead>
            <tbody>
              {noteRows.map((item) => (
                <tr key={item._id}>
                  <Td className="text-forest">{item.message}</Td>
                  <Td className="capitalize">{item.display || "static"}</Td>
                  <Td>{item.active ? "Active" : "Inactive"}</Td>
                  <Td><EditButton onClick={() => { setAnnouncementId(item._id); setAnnouncement({ message: item.message, ctaLabel: item.ctaLabel ?? "", ctaHref: item.ctaHref ?? "", display: item.display ?? "static", displayOrder: String(item.displayOrder ?? 0), startsAt: day(item.startsAt), endsAt: day(item.endsAt), active: Boolean(item.active) }); setAnnouncementOpen(true); }} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
      <Dialog open={offerOpen} title={editing ? "Edit offer" : "Add offer"} onClose={() => setOfferOpen(false)} wide>
        <form onSubmit={(event) => void saveOffer(event)} className="grid gap-3 sm:grid-cols-2">
          <Field label="Title"><input required value={offer.title} onChange={(event) => setOffer({ ...offer, title: event.target.value, slug: editing ? offer.slug : event.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") })} className={control} /></Field>
          <Field label="Page address"><input required value={offer.slug} onChange={(event) => setOffer({ ...offer, slug: event.target.value })} className={control} /></Field>
          <Field label="Type">
            <select value={offer.offerType} onChange={(event) => setOffer({ ...offer, offerType: event.target.value })} className={control}>
              {["percentage", "flat", "buy_more_save_more", "bundle", "division", "free_shipping", "first_purchase", "seasonal", "limited_time"].map((type) => <option key={type} value={type}>{words(type)}</option>)}
            </select>
          </Field>
          <Field label="Status">
            <select value={offer.status} onChange={(event) => setOffer({ ...offer, status: event.target.value })} className={control}>
              {["draft", "scheduled", "published", "archived"].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
          <Field label="Coupon code"><input value={offer.coupon} onChange={(event) => setOffer({ ...offer, coupon: event.target.value.toUpperCase() })} className={control} /></Field>
          <Field label="Display order"><input type="number" min="0" value={offer.priority} onChange={(event) => setOffer({ ...offer, priority: event.target.value })} className={control} /></Field>
          <Field label="Starts"><input type="datetime-local" value={offer.startsAt} onChange={(event) => setOffer({ ...offer, startsAt: event.target.value })} className={control} /></Field>
          <Field label="Ends"><input type="datetime-local" value={offer.endsAt} onChange={(event) => setOffer({ ...offer, endsAt: event.target.value })} className={control} /></Field>
          <Field label="Banner image" className="sm:col-span-2">
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setBannerFile(event.target.files?.[0] ?? null)} className="mt-1 block text-sm" />
            {offer.bannerUrl ? <span className="mt-1 block text-xs text-ink/55">Current image stays in place unless you choose a new file.</span> : null}
          </Field>
          <RuleFields value={offer} products={products} divisions={divisions} onChange={(next) => setOffer({ ...offer, ...next })} />
          <Field label="Description" className="sm:col-span-2"><textarea maxLength={600} value={offer.description} onChange={(event) => setOffer({ ...offer, description: event.target.value })} className={control} /></Field>
          <Field label="Terms" className="sm:col-span-2"><textarea maxLength={800} value={offer.terms} onChange={(event) => setOffer({ ...offer, terms: event.target.value })} className={control} /></Field>
          <div className="sm:col-span-2"><Primary type="submit">Save offer</Primary></div>
        </form>
      </Dialog>
      <Dialog open={announcementOpen} title={announcementId ? "Edit announcement" : "Add announcement"} onClose={() => setAnnouncementOpen(false)}>
        <form onSubmit={(event) => void saveAnnouncement(event)} className="grid gap-3">
          <Field label="Message"><textarea required maxLength={180} value={announcement.message} onChange={(event) => setAnnouncement({ ...announcement, message: event.target.value })} className={control} /></Field>
          <Field label="Button label"><input value={announcement.ctaLabel} onChange={(event) => setAnnouncement({ ...announcement, ctaLabel: event.target.value })} className={control} /></Field>
          <Field label="Button link"><input value={announcement.ctaHref} onChange={(event) => setAnnouncement({ ...announcement, ctaHref: event.target.value })} className={control} /></Field>
          <Field label="Display">
            <select value={announcement.display} onChange={(event) => setAnnouncement({ ...announcement, display: event.target.value })} className={control}>
              <option value="static">Static</option>
              <option value="scroll">Scroll</option>
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={announcement.active} onChange={(event) => setAnnouncement({ ...announcement, active: event.target.checked })} /> Active</label>
          <Primary type="submit">Save announcement</Primary>
        </form>
      </Dialog>
    </section>
  );
}

type ReviewMedia = { url: string; kind: "image" | "video" };
type ReviewRow = {
  _id: string;
  rating: number;
  title?: string;
  body: string;
  status: string;
  format?: "text" | "image" | "video";
  authorName?: string;
  city?: string;
  featured?: boolean;
  verifiedPurchase?: boolean;
  response?: string;
  media?: ReviewMedia[];
  product?: { _id?: string; name?: string } | string;
  customer?: { fullName?: string; phone?: string } | null;
};
type ReviewDraft = {
  id: string;
  product: string;
  authorName: string;
  city: string;
  title: string;
  body: string;
  rating: string;
  format: "text" | "image" | "video";
  status: string;
  featured: boolean;
  verifiedPurchase: boolean;
  response: string;
  media: ReviewMedia[];
};

function emptyReview(): ReviewDraft {
  return { id: "", product: "", authorName: "", city: "", title: "", body: "", rating: "5", format: "text", status: "approved", featured: false, verifiedPurchase: false, response: "", media: [] };
}

function productId(product: ReviewRow["product"]) {
  if (!product) return "";
  if (typeof product === "string") return product;
  return product._id ?? "";
}

function reviewFormat(review: ReviewRow): "text" | "image" | "video" {
  if (review.format === "image" || review.format === "video" || review.format === "text") return review.format;
  if (review.media?.some((item) => item.kind === "video")) return "video";
  if (review.media?.length) return "image";
  return "text";
}

export function ReviewsPanel() {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [products, setProducts] = useState<{ id: string; name: string }[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [format, setFormat] = useState("all");
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [deleteId, setDeleteId] = useState("");
  const [message, setMessage] = useState("");
  const { sort, toggle } = useSort();

  async function load() {
    const [nextReviews, nextProducts] = await Promise.all([
      api<ReviewRow[]>("/api/v1/admin/reviews", {}, refresh),
      api<{ id: string; name: string }[]>("/api/v1/admin/products", {}, refresh),
    ]);
    setReviews(nextReviews);
    setProducts(nextProducts.map((item) => ({ id: item.id, name: item.name })));
  }
  useEffect(() => { load().catch((error: Error) => setMessage(error.message)); }, []);

  const rows = sortRows(reviews.filter((item) => (status === "all" || item.status === status) && (format === "all" || reviewFormat(item) === format) && matches(query, [typeof item.product === "object" ? item.product?.name : "", item.authorName, item.customer?.fullName, item.customer?.phone, item.title, item.body])), sort, (item, key) => {
    if (key === "customer") return item.authorName || item.customer?.fullName || "";
    if (key === "rating") return item.rating;
    if (key === "status") return item.status;
    if (key === "format") return reviewFormat(item);
    return typeof item.product === "object" ? item.product?.name ?? "" : "";
  });

  function openReview(item?: ReviewRow) {
    if (!item) {
      setDraft(emptyReview());
      return;
    }
    setDraft({
      id: item._id,
      product: productId(item.product),
      authorName: item.authorName || item.customer?.fullName || "",
      city: item.city ?? "",
      title: item.title ?? "",
      body: item.body ?? "",
      rating: String(item.rating || 5),
      format: reviewFormat(item),
      status: item.status,
      featured: Boolean(item.featured),
      verifiedPurchase: Boolean(item.verifiedPurchase),
      response: item.response ?? "",
      media: item.media ?? [],
    });
  }

  async function remove() {
    try {
      await api(`/api/v1/admin/reviews/${deleteId}`, { method: "DELETE" }, refresh);
      setDeleteId("");
      setMessage("Review deleted.");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Product, name, or text" className={control} /></Field>
        <Field label="Type">
          <select value={format} onChange={(event) => setFormat(event.target.value)} className={control}>
            <option value="all">All types</option>
            <option value="text">Text</option>
            <option value="image">Photo</option>
            <option value="video">Video</option>
          </select>
        </Field>
        <Field label="Status">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
            <option value="all">All reviews</option>
            {["pending", "approved", "rejected", "hidden"].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </Field>
        <AddButton label="Add review" onClick={() => openReview()} />
      </Toolbar>
      <p className="mb-2 text-xs text-ink/60">{rows.length} shown</p>
      {rows.length === 0 ? <Empty>No reviews match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Product" column="product" sort={sort} onSort={toggle} /><SortTh label="Name" column="customer" sort={sort} onSort={toggle} /><SortTh label="Type" column="format" sort={sort} onSort={toggle} /><SortTh label="Rating" column="rating" sort={sort} onSort={toggle} /><SortTh label="Status" column="status" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item._id}>
                <Td className="text-forest">{typeof item.product === "object" ? item.product?.name || "Product" : "Product"}</Td>
                <Td>{item.authorName || item.customer?.fullName || "Customer"}</Td>
                <Td className="capitalize">{reviewFormat(item) === "image" ? "Photo" : reviewFormat(item)}</Td>
                <Td>{item.rating}/5</Td>
                <Td className="capitalize">{item.status}{item.featured ? " · featured" : ""}</Td>
                <Td>
                  <div className="flex gap-2">
                    <EditButton onClick={() => openReview(item)} />
                    <DeleteButton onClick={() => setDeleteId(item._id)} />
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <ReviewDialog
        draft={draft}
        products={products}
        onClose={() => setDraft(null)}
        onSaved={async (text) => { setDraft(null); setMessage(text); await load(); }}
        onError={setMessage}
      />
      <ConfirmDialog open={Boolean(deleteId)} title="Delete this review?" text="This removes the review from the website and the admin list." confirmLabel="Delete review" onClose={() => setDeleteId("")} onConfirm={() => void remove()} />
    </section>
  );
}

function ReviewDialog({ draft, products, onClose, onSaved, onError }: {
  draft: ReviewDraft | null;
  products: { id: string; name: string }[];
  onClose: () => void;
  onSaved: (text: string) => Promise<void>;
  onError: (value: string) => void;
}) {
  const [form, setForm] = useState<ReviewDraft>(emptyReview());
  const [uploading, setUploading] = useState(false);
  useEffect(() => { if (draft) setForm(draft); }, [draft]);

  async function addFiles(list: FileList | null) {
    if (!list?.length) return;
    setUploading(true);
    const added: ReviewMedia[] = [];
    try {
      for (const file of Array.from(list).slice(0, form.format === "video" ? 1 : 4)) {
        const uploaded = await uploadImage(file);
        added.push({ url: uploaded.url, kind: uploaded.kind === "video" || file.type.startsWith("video/") ? "video" : "image" });
      }
      setForm((current) => ({ ...current, media: form.format === "video" ? added.slice(0, 1) : [...current.media, ...added].filter((item) => item.kind === "image").slice(0, 4) }));
    } catch (error) {
      onError(errorText(error));
    } finally {
      setUploading(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const rating = Number(form.rating);
    if (!form.product) { onError("Choose a product."); return; }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) { onError("Choose a rating from 1 to 5."); return; }
    const payload = {
      product: form.product,
      authorName: form.authorName,
      city: form.city,
      title: form.title,
      body: form.body,
      rating,
      format: form.format,
      status: form.status,
      featured: form.featured,
      verifiedPurchase: form.verifiedPurchase,
      response: form.response,
      media: form.format === "text" ? [] : form.media.filter((item) => item.kind === (form.format === "video" ? "video" : "image")),
    };
    try {
      if (form.id) await api(`/api/v1/admin/reviews/${form.id}`, { method: "PATCH", body: JSON.stringify(payload) }, refresh);
      else await api("/api/v1/admin/reviews", { method: "POST", body: JSON.stringify(payload) }, refresh);
      await onSaved(form.id ? "Review saved." : "Review added.");
    } catch (error) {
      onError(errorText(error));
    }
  }

  return (
    <Dialog open={Boolean(draft)} title={form.id ? "Edit review" : "Add review"} onClose={onClose} wide>
      <form onSubmit={(event) => void save(event)} className="grid gap-3 sm:grid-cols-2">
        <Field label="Product">
          <select required value={form.product} onChange={(event) => setForm({ ...form, product: event.target.value })} className={control}>
            <option value="">Select a product</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
          </select>
        </Field>
        <Field label="Name"><input required value={form.authorName} onChange={(event) => setForm({ ...form, authorName: event.target.value })} className={control} /></Field>
        <Field label="City"><input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} className={control} /></Field>
        <Field label="Rating">
          <select value={form.rating} onChange={(event) => setForm({ ...form, rating: event.target.value })} className={control}>
            {["5", "4", "3", "2", "1"].map((value) => <option key={value} value={value}>{value} of 5</option>)}
          </select>
        </Field>
        <Field label="Type">
          <select value={form.format} onChange={(event) => setForm({ ...form, format: event.target.value === "image" || event.target.value === "video" ? event.target.value : "text", media: [] })} className={control}>
            <option value="text">Text</option>
            <option value="image">Photo</option>
            <option value="video">Video</option>
          </select>
        </Field>
        <Field label="Status">
          <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className={control}>
            {["approved", "pending", "rejected", "hidden"].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </Field>
        <Field label="Title" className="sm:col-span-2"><input value={form.title} maxLength={80} onChange={(event) => setForm({ ...form, title: event.target.value })} className={control} /></Field>
        <Field label={form.format === "text" ? "Review" : "Caption"} className="sm:col-span-2"><textarea required={form.format === "text"} minLength={form.format === "text" ? 12 : undefined} maxLength={1500} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} className={control} rows={4} /></Field>
        {form.format === "text" ? null : (
          <div className="grid gap-2 sm:col-span-2">
            <div className={form.format === "video" ? "grid gap-2" : "grid gap-2 sm:grid-cols-4"}>
              {form.media.filter((item) => item.kind === (form.format === "video" ? "video" : "image")).map((item) => (
                <div key={item.url} className="border border-beige bg-white p-2">
                  {item.kind === "video" ? <video src={item.url} controls className="aspect-video w-full bg-beige" /> : <img src={item.url} alt="" className="aspect-square w-full object-cover" />}
                  <button type="button" onClick={() => setForm({ ...form, media: form.media.filter((media) => media.url !== item.url) })} className="mt-2 text-xs text-forest">Remove</button>
                </div>
              ))}
            </div>
            <Field label={form.format === "video" ? "Video" : "Photos"}>
              <input type="file" accept={form.format === "video" ? "video/mp4" : "image/jpeg,image/png,image/webp"} multiple={form.format === "image"} disabled={uploading} onChange={(event) => { const next = event.target.files; event.currentTarget.value = ""; void addFiles(next); }} className="mt-1 block text-sm" />
              {uploading ? <span className="mt-1 block text-xs text-ink/70">Uploading…</span> : null}
            </Field>
          </div>
        )}
        <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} /> Show on the homepage</label>
        <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={form.verifiedPurchase} onChange={(event) => setForm({ ...form, verifiedPurchase: event.target.checked })} /> Verified purchase</label>
        <Field label="Public response" className="sm:col-span-2"><textarea maxLength={800} value={form.response} onChange={(event) => setForm({ ...form, response: event.target.value })} className={control} rows={3} /></Field>
        <div className="sm:col-span-2"><Primary type="submit">{form.id ? "Save review" : "Add review"}</Primary></div>
      </form>
    </Dialog>
  );
}
