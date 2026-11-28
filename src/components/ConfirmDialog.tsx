"use client";

import { useEffect } from "react";

export function ConfirmDialog({
  open,
  title,
  text,
  confirmLabel,
  pending = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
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
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-forest/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="w-full max-w-md border border-beige bg-cream p-6">
        <h2 id="confirm-title" className="font-display text-3xl text-forest">{title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-ink/75">{text}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button type="button" disabled={pending} onClick={onConfirm} className="bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream disabled:opacity-60">{confirmLabel}</button>
          <button type="button" onClick={onClose} className="border border-beige bg-white px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-forest">Go back</button>
        </div>
      </div>
    </div>
  );
}
