"use client";

import { ReactNode, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";

export const refresh = "/api/v1/admin/refresh";
export const control = "mt-1 w-full border border-beige bg-white px-3 py-2 text-sm text-forest";

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : "That could not be saved.";
}

export function day(value?: string | null) {
  return value ? value.slice(0, 10) : "";
}

export function rupee(value: number | null | undefined) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  return `₹${value}`;
}

export function words(value?: string | null) {
  return (value || "—").replaceAll("_", " ");
}

export function matches(query: string, parts: (string | number | null | undefined)[]) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return parts.join(" ").toLowerCase().includes(needle);
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">{children}</div>;
}

export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`block min-w-40 flex-1 text-sm text-forest ${className}`}>{label}{children}</label>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-sm text-forest">{children}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="border border-beige bg-white px-4 py-6 text-sm text-ink/70">{children}</p>;
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto border border-beige bg-white">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children }: { children: ReactNode }) {
  return <th className="border-b border-beige bg-beige/70 px-3 py-2 text-[0.68rem] font-medium uppercase tracking-[0.12em] text-forest">{children}</th>;
}

export type Sort = { key: string; dir: "asc" | "desc" };

export function useSort() {
  const [sort, setSort] = useState<Sort | null>(null);
  function toggle(key: string) {
    setSort((current) => {
      if (current?.key !== key) return { key, dir: "asc" };
      if (current.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  }
  return { sort, toggle };
}

export function sortRows<T>(rows: T[], sort: Sort | null, pick: (row: T, key: string) => string | number | null | undefined) {
  if (!sort) return rows;
  const direction = sort.dir === "asc" ? 1 : -1;
  const blank = (value: string | number | null | undefined) => value == null || value === "";
  return [...rows].sort((left, right) => {
    const a = pick(left, sort.key);
    const b = pick(right, sort.key);
    if (blank(a) && blank(b)) return 0;
    if (blank(a)) return 1;
    if (blank(b)) return -1;
    const compared = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
    return compared * direction;
  });
}

export function SortTh({ label, column, sort, onSort }: { label: string; column: string; sort: Sort | null; onSort: (key: string) => void }) {
  const active = sort?.key === column;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className="border-b border-beige bg-beige/70 px-3 py-2 text-forest">
      <button type="button" onClick={() => onSort(column)} className="inline-flex items-center gap-1.5 text-left text-[0.68rem] font-medium uppercase tracking-[0.12em]">
        {label}
        <Icon className={`h-3.5 w-3.5 ${active ? "text-forest" : "text-forest/40"}`} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </th>
  );
}

export function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={`border-b border-beige/80 px-3 py-2 align-middle text-ink ${className}`}>{children}</td>;
}

export function Primary({ children, type = "button", onClick, disabled }: { children: ReactNode; type?: "button" | "submit"; onClick?: () => void; disabled?: boolean }) {
  return <button type={type} onClick={onClick} disabled={disabled} className="bg-forest px-4 py-2 text-xs uppercase tracking-[0.14em] text-cream disabled:opacity-60">{children}</button>;
}

export function Quiet({ children, type = "button", onClick }: { children: ReactNode; type?: "button" | "submit"; onClick?: () => void }) {
  return <button type={type} onClick={onClick} className="border border-beige bg-white px-3 py-2 text-xs uppercase tracking-[0.12em] text-forest">{children}</button>;
}

export function IconButton({ label, onClick, children, tone = "quiet" }: { label: string; onClick?: () => void; children: ReactNode; tone?: "quiet" | "danger" | "solid" }) {
  const toneClass = tone === "solid" ? "border-forest bg-forest text-cream" : tone === "danger" ? "border-beige bg-white text-[#9b2c2c]" : "border-beige bg-white text-forest";
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={`inline-flex h-9 w-9 items-center justify-center border ${toneClass}`}>
      {children}
    </button>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <IconButton label={label} onClick={onClick} tone="solid"><Plus className="h-4 w-4" strokeWidth={1.75} /></IconButton>;
}

export function EditButton({ label = "Edit", onClick }: { label?: string; onClick: () => void }) {
  return <IconButton label={label} onClick={onClick}><Pencil className="h-4 w-4" strokeWidth={1.75} /></IconButton>;
}

export function DeleteButton({ label = "Delete", onClick }: { label?: string; onClick: () => void }) {
  return <IconButton label={label} onClick={onClick} tone="danger"><Trash2 className="h-4 w-4" strokeWidth={1.75} /></IconButton>;
}

export function ShowButton({ hidden, onClick }: { hidden: boolean; onClick: () => void }) {
  return <IconButton label={hidden ? "Show" : "Hide"} onClick={onClick}>{hidden ? <Eye className="h-4 w-4" strokeWidth={1.75} /> : <EyeOff className="h-4 w-4" strokeWidth={1.75} />}</IconButton>;
}

export function Dialog({ open, title, onClose, children, wide = false }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-forest/45 p-4 sm:p-8" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`my-4 w-full border border-beige bg-cream shadow-[0_24px_60px_-36px_rgba(18,59,32,0.8)] ${wide ? "max-w-3xl" : "max-w-xl"}`}>
        <div className="flex items-center justify-between gap-4 border-b border-beige px-5 py-4">
          <h2 className="font-display text-2xl text-forest">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" title="Close" className="inline-flex h-9 w-9 items-center justify-center border border-beige bg-white text-forest"><X className="h-4 w-4" strokeWidth={1.75} /></button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
