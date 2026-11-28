"use client";

import { FormEvent, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { api } from "@/lib/browser-api";
import { ConfirmDialog } from "../ConfirmDialog";
import { AddButton, DeleteButton, Dialog, EditButton, Empty, Field, IconButton, Notice, Primary, ShowButton, SortTh, Table, Td, Th, Toolbar, control, errorText, matches, refresh, rupee, sortRows, useSort, words } from "./ui";

type Division = { _id: string; name: string; slug: string; tagline?: string; description?: string };
type Media = { url: string; alt?: string; kind?: string };
type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  price: number | null;
  salePrice?: number | null;
  weight?: number | null;
  weightUnit?: string;
  stockQuantity?: number;
  status?: string;
  availability?: string;
  sellMode?: string;
  shortDescription?: string;
  description?: string;
  ingredients?: string;
  storageInstructions?: string;
  specifications?: { label?: string; value?: string }[];
  applications?: string[];
  seoTitle?: string;
  seoDescription?: string;
  media?: Media[];
  variants?: { label: string }[];
  division?: { slug?: string; name?: string } | null;
  categories?: { id?: string; slug?: string; name?: string }[];
};
type Banner = { _id: string; title: string; href?: string; imageUrl?: string; active?: boolean };

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function uploadImage(file: File) {
  const body = new FormData();
  body.set("file", file);
  return api<{ url: string }>("/api/v1/admin/media", { method: "POST", body }, refresh);
}

function useCatalog() {
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [message, setMessage] = useState("");

  async function load() {
    const [divisionRows, productRows, bannerRows] = await Promise.all([
      api<Division[]>("/api/v1/admin/divisions", {}, refresh),
      api<Product[]>("/api/v1/admin/products", {}, refresh),
      api<Banner[]>("/api/v1/admin/banners", {}, refresh),
    ]);
    setDivisions(divisionRows);
    setProducts(productRows);
    setBanners(bannerRows);
  }

  useEffect(() => {
    load().catch((error: Error) => setMessage(error.message));
  }, []);

  return { divisions, products, banners, message, setMessage, load };
}

export function ProductsPanel() {
  const { divisions, products, message, setMessage, load } = useCatalog();
  const [query, setQuery] = useState("");
  const [division, setDivision] = useState("all");
  const [status, setStatus] = useState("current");
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [deleteId, setDeleteId] = useState("");
  const { sort, toggle } = useSort();

  const rows = sortRows(products.filter((product) => {
    if (division !== "all" && product.division?.slug !== division) return false;
    if (status === "current" && product.status === "archived") return false;
    if (status !== "all" && status !== "current" && product.status !== status) return false;
    return matches(query, [product.name, product.sku, product.slug, product.division?.name]);
  }), sort, (product, key) => {
    if (key === "division") return product.division?.name ?? "";
    if (key === "weight") return product.weight == null ? null : product.weight * (product.weightUnit === "kg" ? 1000 : 1);
    if (key === "price") return product.price;
    if (key === "sale") return product.salePrice;
    if (key === "stock") return product.stockQuantity ?? 0;
    if (key === "status") return product.status ?? "";
    return product.name;
  });

  async function remove() {
    try {
      await api(`/api/v1/admin/products/${deleteId}`, { method: "DELETE" }, refresh);
      setDeleteId("");
      setDraft(null);
      setMessage("Product deleted.");
      await load();
    } catch (error) {
      setMessage(errorText(error));
    }
  }

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, SKU, or slug" className={control} />
        </Field>
        <Field label="Division">
          <select value={division} onChange={(event) => setDivision(event.target.value)} className={control}>
            <option value="all">All divisions</option>
            {divisions.map((item) => <option key={item._id} value={item.slug}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={control}>
            <option value="current">Hide archived</option>
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </Field>
        <AddButton label="Add product" onClick={() => setDraft(emptyProduct(divisions[0]?._id ?? ""))} />
      </Toolbar>
      <p className="mb-2 text-xs text-ink/60">{rows.length} shown</p>
      {rows.length === 0 ? <Empty>No products match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Product" column="name" sort={sort} onSort={toggle} /><SortTh label="Division" column="division" sort={sort} onSort={toggle} /><SortTh label="Weight" column="weight" sort={sort} onSort={toggle} /><SortTh label="Original" column="price" sort={sort} onSort={toggle} /><SortTh label="Discount" column="sale" sort={sort} onSort={toggle} /><SortTh label="Stock" column="stock" sort={sort} onSort={toggle} /><SortTh label="Status" column="status" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {rows.map((product) => (
              <tr key={product.id}>
                <Td><span className="block text-forest">{product.name}</span><span className="text-xs text-ink/55">{product.sku}</span></Td>
                <Td>{product.division?.name || "—"}</Td>
                <Td>{product.weight == null ? "—" : `${product.weight} ${product.weightUnit === "kg" ? "kg" : "g"}`}</Td>
                <Td>{product.price == null ? "On request" : rupee(product.price)}</Td>
                <Td>{product.salePrice == null ? "—" : rupee(product.salePrice)}</Td>
                <Td>{product.stockQuantity ?? 0}</Td>
                <Td className="capitalize">{words(product.status)}</Td>
                <Td>
                  <div className="flex gap-2">
                    <EditButton onClick={() => setDraft(fromProduct(product, divisions))} />
                    <DeleteButton onClick={() => setDeleteId(product.id)} />
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <ProductDialog
        draft={draft}
        divisions={divisions}
        products={products}
        onClose={() => setDraft(null)}
        onSaved={async (text) => { setDraft(null); setMessage(text); await load(); }}
        onError={setMessage}
      />
      <ConfirmDialog open={Boolean(deleteId)} title="Delete this product?" text="This removes the product from the catalogue. Orders already placed keep their item details." confirmLabel="Delete product" onClose={() => setDeleteId("")} onConfirm={() => void remove()} />
    </section>
  );
}

type ProductDraft = {
  mode: "create" | "edit";
  id: string;
  name: string;
  slug: string;
  sku: string;
  division: string;
  shortDescription: string;
  description: string;
  ingredients: string;
  storageInstructions: string;
  specifications: { label: string; value: string }[];
  applications: string[];
  original: string;
  discount: string;
  weight: string;
  weightUnit: "g" | "kg";
  stock: string;
  status: string;
  seoTitle: string;
  seoDescription: string;
  sellMode: string;
  media: Media[];
};

function takenSlugs(products: Product[], exceptId = "") {
  return products.filter((product) => product.id !== exceptId).map((product) => product.slug);
}

function takenSkus(products: Product[], exceptId = "") {
  return products.filter((product) => product.id !== exceptId).map((product) => product.sku);
}

function uniqueSlug(name: string, products: Product[], exceptId = "") {
  const base = slugify(name);
  if (!base) return "";
  const taken = takenSlugs(products, exceptId);
  if (!taken.includes(base)) return base;
  let count = 2;
  while (taken.includes(`${base}-${count}`)) count += 1;
  return `${base}-${count}`;
}

function uniqueSku(slug: string, products: Product[], exceptId = "") {
  const body = slug.toUpperCase().replace(/-/g, "").slice(0, 16) || "ITEM";
  const base = `VED-${body}`;
  const taken = takenSkus(products, exceptId);
  if (!taken.includes(base)) return base;
  let count = 2;
  while (taken.includes(`${base}${count}`)) count += 1;
  return `${base}${count}`;
}

function emptyProduct(division: string): ProductDraft {
  return {
    mode: "create", id: "", name: "", slug: "", sku: "", division, shortDescription: "", description: "", ingredients: "", storageInstructions: "", specifications: [], applications: [],
    original: "", discount: "", weight: "", weightUnit: "g", stock: "0", status: "published", seoTitle: "", seoDescription: "",
    sellMode: "both", media: [],
  };
}

function fromProduct(product: Product, divisions: Division[]): ProductDraft {
  return {
    mode: "edit",
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    division: divisions.find((item) => item.slug === product.division?.slug)?._id ?? "",
    shortDescription: product.shortDescription ?? "",
    description: product.description ?? "",
    ingredients: product.ingredients ?? "",
    storageInstructions: product.storageInstructions ?? "",
    specifications: (product.specifications ?? []).map((row) => ({ label: row.label ?? "", value: row.value ?? "" })),
    applications: (product.applications ?? []).filter(Boolean),
    original: product.price == null ? "" : String(product.price),
    discount: product.salePrice == null ? "" : String(product.salePrice),
    weight: product.weight == null ? "" : String(product.weight),
    weightUnit: product.weightUnit === "kg" ? "kg" : "g",
    stock: String(product.stockQuantity ?? 0),
    status: product.status ?? "published",
    seoTitle: product.seoTitle ?? "",
    seoDescription: product.seoDescription ?? "",
    sellMode: product.sellMode ?? "both",
    media: product.media ?? [],
  };
}

function ProductDialog({ draft, divisions, products, onClose, onSaved, onError }: {
  draft: ProductDraft | null;
  divisions: Division[];
  products: Product[];
  onClose: () => void;
  onSaved: (text: string) => Promise<void>;
  onError: (value: string) => void;
}) {
  const [form, setForm] = useState<ProductDraft>(emptyProduct(""));
  const [uploading, setUploading] = useState(false);
  useEffect(() => { if (draft) setForm(draft); }, [draft]);

  function nameChange(name: string) {
    if (form.mode === "edit") {
      setForm({ ...form, name });
      return;
    }
    const slug = uniqueSlug(name, products);
    setForm({ ...form, name, slug, sku: slug ? uniqueSku(slug, products) : "" });
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= form.media.length) return;
    const media = [...form.media];
    const [item] = media.splice(index, 1);
    media.splice(target, 0, item);
    setForm({ ...form, media });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const original = form.original.trim() === "" ? null : Number(form.original);
    const discount = form.discount.trim() === "" ? null : Number(form.discount);
    const weight = form.weight.trim() === "" ? null : Number(form.weight);
    if (original != null && (Number.isNaN(original) || original < 0)) { onError("Enter a valid original price."); return; }
    if (discount != null && (Number.isNaN(discount) || discount < 0)) { onError("Enter a valid discount price."); return; }
    if (discount != null && original == null) { onError("Add an original price before a discount price."); return; }
    if (discount != null && original != null && discount > original) { onError("The discount price must be the original price or lower."); return; }
    if (weight != null && (Number.isNaN(weight) || weight < 0)) { onError("Enter a valid weight."); return; }
    if (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0) { onError("Enter a whole stock quantity."); return; }
    const stockQuantity = Number(form.stock);
    const media = form.media.map((item) => ({ url: item.url, alt: item.alt ?? "", kind: item.kind ?? "image" }));
    const shared = {
      name: form.name,
      slug: form.slug,
      sku: form.sku,
      shortDescription: form.shortDescription,
      description: form.description,
      ingredients: form.ingredients,
      storageInstructions: form.storageInstructions,
      specifications: form.specifications.filter((row) => row.label.trim() && row.value.trim()),
      applications: form.applications.map((item) => item.trim()).filter(Boolean),
      seoTitle: form.seoTitle,
      seoDescription: form.seoDescription,
      price: original,
      salePrice: discount,
      weight,
      weightUnit: form.weightUnit,
      stockQuantity,
      availability: stockQuantity > 0 && original != null ? "in_stock" : "quote",
      status: form.status,
      media,
    };
    try {
      if (form.mode === "create") {
        await api("/api/v1/admin/products", {
          method: "POST",
          body: JSON.stringify({ ...shared, division: form.division, categories: [], sellMode: original == null ? "bulk" : "both" }),
        }, refresh);
        await onSaved("Product published.");
        return;
      }
      await api(`/api/v1/admin/products/${form.id}`, {
        method: "PATCH",
        body: JSON.stringify({ ...shared, sellMode: original == null ? "bulk" : form.sellMode === "bulk" ? "both" : form.sellMode }),
      }, refresh);
      await onSaved("Product saved.");
    } catch (error) {
      onError(errorText(error));
    }
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    const added: Media[] = [];
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadImage(file);
        added.push({ url: uploaded.url, alt: "", kind: "image" });
      }
      setForm((current) => ({ ...current, media: [...current.media, ...added] }));
    } catch (error) {
      if (added.length) setForm((current) => ({ ...current, media: [...current.media, ...added] }));
      onError(errorText(error));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog open={Boolean(draft)} title={form.mode === "edit" ? "Edit product" : "Add product"} onClose={onClose} wide>
      <form onSubmit={(event) => void save(event)} className="grid gap-3 sm:grid-cols-2">
        <Field label="Product name"><input required value={form.name} onChange={(event) => nameChange(event.target.value)} className={control} /></Field>
        <Field label="Slug"><input required readOnly value={form.slug} className={`${control} bg-cream`} /></Field>
        <Field label="SKU"><input required readOnly value={form.sku} className={`${control} bg-cream`} /></Field>
        <Field label="Status">
          <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className={control}>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </Field>
        {form.mode === "create" ? (
          <Field label="Division">
            <select required value={form.division} onChange={(event) => setForm({ ...form, division: event.target.value })} className={control}>
              <option value="">Select a division</option>
              {divisions.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
          </Field>
        ) : <Field label="Division"><input value={divisions.find((item) => item._id === form.division)?.name || "Current division"} readOnly className={`${control} bg-cream`} /></Field>}
        <Field label="Weight">
          <div className="mt-1 grid grid-cols-[1fr_5.5rem] gap-2">
            <input value={form.weight} onChange={(event) => setForm({ ...form, weight: event.target.value })} inputMode="decimal" placeholder="250" className="w-full border border-beige bg-white px-3 py-2 text-sm text-forest" />
            <select value={form.weightUnit} onChange={(event) => setForm({ ...form, weightUnit: event.target.value === "kg" ? "kg" : "g" })} className="w-full border border-beige bg-white px-2 py-2 text-sm text-forest">
              <option value="g">gram</option>
              <option value="kg">kg</option>
            </select>
          </div>
        </Field>
        <Field label="Original price"><input value={form.original} onChange={(event) => setForm({ ...form, original: event.target.value })} inputMode="decimal" placeholder="Leave blank for a quote" className={control} /></Field>
        <Field label="Discount price"><input value={form.discount} onChange={(event) => setForm({ ...form, discount: event.target.value })} inputMode="decimal" placeholder="Optional" className={control} /></Field>
        <Field label="Stock"><input required value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} className={control} /></Field>
        <Field label="Short description" className="sm:col-span-2"><textarea value={form.shortDescription} onChange={(event) => setForm({ ...form, shortDescription: event.target.value })} className={control} rows={2} /></Field>
        <Field label="Description" className="sm:col-span-2"><textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={control} rows={3} /></Field>
        <Field label="Ingredients" className="sm:col-span-2"><textarea value={form.ingredients} onChange={(event) => setForm({ ...form, ingredients: event.target.value })} className={control} rows={2} /></Field>
        <Field label="Storage" className="sm:col-span-2"><textarea value={form.storageInstructions} onChange={(event) => setForm({ ...form, storageInstructions: event.target.value })} className={control} rows={2} /></Field>
        <div className="grid gap-2 sm:col-span-2">
          <p className="text-sm text-forest">Specifications</p>
          {form.specifications.map((row, index) => (
            <div key={`spec-${index}`} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input value={row.label} placeholder="Label" onChange={(event) => setForm({ ...form, specifications: form.specifications.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item) })} className="w-full border border-beige bg-white px-3 py-2 text-sm text-forest" />
              <input value={row.value} placeholder="Value" onChange={(event) => setForm({ ...form, specifications: form.specifications.map((item, itemIndex) => itemIndex === index ? { ...item, value: event.target.value } : item) })} className="w-full border border-beige bg-white px-3 py-2 text-sm text-forest" />
              <IconButton label="Remove specification" tone="danger" onClick={() => setForm({ ...form, specifications: form.specifications.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-4 w-4" strokeWidth={1.75} /></IconButton>
            </div>
          ))}
          <button type="button" onClick={() => setForm({ ...form, specifications: [...form.specifications, { label: "", value: "" }] })} className="w-fit text-sm text-forest">Add specification</button>
        </div>
        <div className="grid gap-2 sm:col-span-2">
          <p className="text-sm text-forest">Applications</p>
          {form.applications.map((item, index) => (
            <div key={`use-${index}`} className="grid grid-cols-[1fr_auto] gap-2">
              <input value={item} placeholder="How this product is used" onChange={(event) => setForm({ ...form, applications: form.applications.map((value, itemIndex) => itemIndex === index ? event.target.value : value) })} className="w-full border border-beige bg-white px-3 py-2 text-sm text-forest" />
              <IconButton label="Remove application" tone="danger" onClick={() => setForm({ ...form, applications: form.applications.filter((_, itemIndex) => itemIndex !== index) })}><Trash2 className="h-4 w-4" strokeWidth={1.75} /></IconButton>
            </div>
          ))}
          <button type="button" onClick={() => setForm({ ...form, applications: [...form.applications, ""] })} className="w-fit text-sm text-forest">Add application</button>
        </div>
        <details className="border border-beige bg-white sm:col-span-2">
          <summary className="cursor-pointer px-3 py-2 text-sm text-forest">Advanced</summary>
          <div className="grid gap-3 border-t border-beige p-3">
            <Field label="SEO title"><input value={form.seoTitle} onChange={(event) => setForm({ ...form, seoTitle: event.target.value })} className={control} /></Field>
            <Field label="SEO description"><textarea value={form.seoDescription} onChange={(event) => setForm({ ...form, seoDescription: event.target.value })} className={control} rows={2} /></Field>
          </div>
        </details>
        <div className="grid gap-2 sm:col-span-2">
          {form.media.map((item, index) => (
            <div key={`${item.url}-${index}`} className="grid gap-2 border border-beige bg-white p-3 sm:grid-cols-[64px_1fr]">
              <img src={item.url} alt="" className="h-14 w-14 object-cover" />
              <div>
                <Field label="Caption"><input value={item.alt ?? ""} onChange={(event) => setForm({ ...form, media: form.media.map((photo, photoIndex) => photoIndex === index ? { ...photo, alt: event.target.value } : photo) })} className={control} /></Field>
                <div className="mt-2 flex gap-2">
                  <IconButton label="Move photo up" onClick={() => move(index, -1)}><ChevronUp className="h-4 w-4" strokeWidth={1.75} /></IconButton>
                  <IconButton label="Move photo down" onClick={() => move(index, 1)}><ChevronDown className="h-4 w-4" strokeWidth={1.75} /></IconButton>
                  <IconButton label="Remove photo" tone="danger" onClick={() => setForm({ ...form, media: form.media.filter((_, photoIndex) => photoIndex !== index) })}><Trash2 className="h-4 w-4" strokeWidth={1.75} /></IconButton>
                </div>
              </div>
            </div>
          ))}
          <Field label="Photos">
            <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={uploading} className="mt-1 block text-sm" onChange={(event) => {
              const next = event.target.files;
              event.currentTarget.value = "";
              void addPhotos(next);
            }} />
            {uploading ? <p className="mt-1 text-xs text-ink/70">Uploading photos…</p> : null}
          </Field>
        </div>
        <div className="sm:col-span-2"><Primary type="submit">{form.mode === "edit" ? "Save product" : "Publish product"}</Primary></div>
      </form>
    </Dialog>
  );
}

export function DivisionsPanel() {
  const { divisions, message, setMessage, load } = useCatalog();
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Division | null>(null);
  const { sort, toggle } = useSort();
  const rows = sortRows(divisions.filter((division) => matches(query, [division.name, division.slug, division.tagline])), sort, (division, key) => key === "tagline" ? division.tagline ?? "" : division.name);

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or tagline" className={control} /></Field>
      </Toolbar>
      {rows.length === 0 ? <Empty>No divisions match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Division" column="name" sort={sort} onSort={toggle} /><SortTh label="Tagline" column="tagline" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {rows.map((division) => (
              <tr key={division._id}>
                <Td><span className="block text-forest">{division.name}</span><span className="text-xs text-ink/55">{division.slug}</span></Td>
                <Td>{division.tagline || "—"}</Td>
                <Td><EditButton onClick={() => setDraft(division)} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <DivisionDialog draft={draft} onClose={() => setDraft(null)} onSaved={async () => { setDraft(null); setMessage("Division saved."); await load(); }} onError={setMessage} />
    </section>
  );
}

function DivisionDialog({ draft, onClose, onSaved, onError }: { draft: Division | null; onClose: () => void; onSaved: () => Promise<void>; onError: (value: string) => void }) {
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  useEffect(() => {
    if (!draft) return;
    setTagline(draft.tagline ?? "");
    setDescription(draft.description ?? "");
  }, [draft]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    try {
      await api(`/api/v1/admin/divisions/${draft._id}`, { method: "PATCH", body: JSON.stringify({ tagline, description }) }, refresh);
      await onSaved();
    } catch (error) {
      onError(errorText(error));
    }
  }

  return (
    <Dialog open={Boolean(draft)} title={draft ? `Edit ${draft.name}` : "Edit division"} onClose={onClose}>
      <form onSubmit={(event) => void save(event)} className="grid gap-3">
        <Field label="Tagline"><input value={tagline} onChange={(event) => setTagline(event.target.value)} className={control} /></Field>
        <Field label="Description"><textarea value={description} onChange={(event) => setDescription(event.target.value)} className={control} rows={4} /></Field>
        <Primary type="submit">Save division</Primary>
      </form>
    </Dialog>
  );
}

export function BannersPanel() {
  const { banners, message, setMessage, load } = useCatalog();
  const [query, setQuery] = useState("");
  const [visibility, setVisibility] = useState("all");
  const [open, setOpen] = useState(false);
  const { sort, toggle } = useSort();
  const rows = sortRows(banners.filter((banner) => (visibility === "all" || (visibility === "visible" ? banner.active !== false : banner.active === false)) && matches(query, [banner.title, banner.href])), sort, (banner, key) => {
    if (key === "link") return banner.href ?? "";
    if (key === "visibility") return banner.active === false ? "hidden" : "visible";
    return banner.title;
  });

  return (
    <section>
      {message ? <Notice>{message}</Notice> : null}
      <Toolbar>
        <Field label="Search"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title" className={control} /></Field>
        <Field label="Visibility">
          <select value={visibility} onChange={(event) => setVisibility(event.target.value)} className={control}>
            <option value="all">All banners</option>
            <option value="visible">Visible</option>
            <option value="hidden">Hidden</option>
          </select>
        </Field>
        <AddButton label="Add banner" onClick={() => setOpen(true)} />
      </Toolbar>
      {rows.length === 0 ? <Empty>No banners match this search.</Empty> : (
        <Table>
          <thead><tr><SortTh label="Banner" column="title" sort={sort} onSort={toggle} /><SortTh label="Link" column="link" sort={sort} onSort={toggle} /><SortTh label="Visibility" column="visibility" sort={sort} onSort={toggle} /><Th> </Th></tr></thead>
          <tbody>
            {rows.map((banner) => (
              <tr key={banner._id}>
                <Td className="text-forest">{banner.title}</Td>
                <Td>{banner.href || "—"}</Td>
                <Td>{banner.active === false ? "Hidden" : "Visible"}</Td>
                <Td>
                  <ShowButton hidden={banner.active === false} onClick={() => {
                    api(`/api/v1/admin/banners/${banner._id}`, { method: "PATCH", body: JSON.stringify({ active: banner.active === false }) }, refresh)
                      .then(() => load())
                      .then(() => setMessage(banner.active === false ? "Banner is visible." : "Banner is hidden."))
                      .catch((error: Error) => setMessage(error.message));
                  }} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <BannerDialog open={open} count={banners.length} onClose={() => setOpen(false)} onSaved={async () => { setOpen(false); setMessage("Banner published."); await load(); }} onError={setMessage} />
    </section>
  );
}

function BannerDialog({ open, count, onClose, onSaved, onError }: { open: boolean; count: number; onClose: () => void; onSaved: () => Promise<void>; onError: (value: string) => void }) {
  const [title, setTitle] = useState("");
  const [href, setHref] = useState("/products");
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => { if (open) { setTitle(""); setHref("/products"); setFile(null); } }, [open]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!file) { onError("Choose a banner image."); return; }
    try {
      const imageUrl = (await uploadImage(file)).url;
      await api("/api/v1/admin/banners", { method: "POST", body: JSON.stringify({ title, href, imageUrl, placement: "homepage", active: true, displayOrder: count }) }, refresh);
      await onSaved();
    } catch (error) {
      onError(errorText(error));
    }
  }

  return (
    <Dialog open={open} title="Add banner" onClose={onClose}>
      <form onSubmit={(event) => void save(event)} className="grid gap-3">
        <Field label="Banner title"><input required value={title} onChange={(event) => setTitle(event.target.value)} className={control} /></Field>
        <Field label="Link"><input value={href} onChange={(event) => setHref(event.target.value)} className={control} /></Field>
        <Field label="Banner image"><input required type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-1 block text-sm" /></Field>
        <Primary type="submit">Publish banner</Primary>
      </form>
    </Dialog>
  );
}
