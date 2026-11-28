"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/browser-api";
import { cn } from "@/lib/cn";

function StarIcon({ filled, large = false }: { filled: boolean; large?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={cn(large ? "h-8 w-8" : "h-4 w-4", filled ? "text-gold" : "text-beige")} aria-hidden="true">
      <path fill="currentColor" d="M12 2.4 14.1 8.7h6.6l-5.3 3.9 2 6.4L12 15.4 6.6 19l2-6.4-5.3-3.9h6.6L12 2.4Z" />
    </svg>
  );
}

function StarPicker({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const [hover, setHover] = useState(0);
  const active = hover || value;

  function move(next: number) {
    const star = Math.min(5, Math.max(1, next));
    onChange(star);
    setHover(star);
  }

  return (
    <div>
      <p id="review-rating-label" className="text-sm text-forest">Rating <span className="text-[#dc2626]" aria-hidden="true">*</span></p>
      <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-labelledby="review-rating-label" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            onMouseEnter={() => setHover(star)}
            onFocus={() => setHover(star)}
            onBlur={() => setHover(0)}
            onClick={() => onChange(star)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight" || event.key === "ArrowUp") {
                event.preventDefault();
                move(value + 1);
              }
              if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
                event.preventDefault();
                move(value - 1);
              }
            }}
            className="p-0.5"
          >
            <StarIcon filled={star <= active} large />
          </button>
        ))}
        <span className="ml-2 text-sm text-ink/70">{active} of 5</span>
      </div>
    </div>
  );
}

const statusCopy: Record<string, string> = {
  pending: "Your review is waiting for approval.",
  approved: "Your review is published.",
  rejected: "This review was not published.",
  hidden: "This review is hidden.",
};

export function OrderReviewForm({ orderId, productId, productName, status }: { orderId: string; productId: string; productName: string; status?: string }) {
  const [format, setFormat] = useState<"text" | "image" | "video">("text");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [city, setCity] = useState("");
  const [showName, setShowName] = useState(false);
  const [showCity, setShowCity] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ key: string; url: string; video: boolean }[]>([]);
  const [message, setMessage] = useState(status ? statusCopy[status] || "This product has a review on this order." : "");
  const [sent, setSent] = useState(Boolean(status));

  useEffect(() => () => previews.forEach((item) => URL.revokeObjectURL(item.url)), [previews]);

  function chooseFiles(list: FileList | null) {
    const limit = format === "video" ? 1 : 4;
    const next = Array.from(list ?? []).slice(0, limit);
    setFiles(next);
    setPreviews(next.map((file) => ({
      key: `${file.name}-${file.size}-${file.lastModified}`,
      url: URL.createObjectURL(file),
      video: file.type.startsWith("video/"),
    })));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    if (format === "text" && body.trim().length < 12) {
      setMessage("Write at least 12 characters.");
      return;
    }
    if (format === "image" && !files.length) {
      setMessage("Add at least one photo.");
      return;
    }
    if (format === "video" && files.length !== 1) {
      setMessage("Add one video.");
      return;
    }
    const data = new FormData();
    data.set("orderId", orderId);
    data.set("productId", productId);
    data.set("format", format);
    data.set("rating", String(rating));
    data.set("title", title);
    data.set("body", body);
    data.set("city", city);
    data.set("showName", String(showName));
    data.set("showCity", String(showCity));
    files.forEach((file) => data.append("media", file));
    try {
      await api("/api/v1/reviews", { method: "POST", body: data });
      setSent(true);
      setMessage("Your review was submitted and will appear after it is approved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The review could not be submitted.");
    }
  }

  return (
    <article className="border border-beige bg-cream p-4 sm:p-5">
      <h3 className="font-display text-2xl text-forest">{productName}</h3>
      {sent ? <p className="mt-3 text-sm text-ink/75">{message}</p> : (
        <form onSubmit={submit} className="mt-4 grid gap-3">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Review type">
            {(["text", "image", "video"] as const).map((item) => (
              <button key={item} type="button" role="radio" aria-checked={format === item} onClick={() => { setFormat(item); setFiles([]); setPreviews([]); }} className={cn("border px-3 py-2 text-[0.72rem] uppercase tracking-[0.14em]", format === item ? "border-forest bg-forest text-cream" : "border-beige bg-white text-forest")}>
                {item === "text" ? "Text" : item === "image" ? "Photo" : "Video"}
              </button>
            ))}
          </div>
          <StarPicker value={rating} onChange={setRating} />
          <label className="text-sm text-forest">Title
            <input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} className="mt-2 w-full border border-beige bg-white px-3 py-3" />
          </label>
          <label className="text-sm text-forest">{format === "text" ? "Review" : "Caption"}
            <textarea required={format === "text"} minLength={format === "text" ? 12 : undefined} maxLength={1500} value={body} onChange={(event) => setBody(event.target.value)} className="mt-2 w-full border border-beige bg-white px-3 py-3" />
          </label>
          {format === "text" ? null : (
            <label className="text-sm text-forest">{format === "video" ? "Video" : "Photos"}
              <input type="file" accept={format === "video" ? "video/mp4" : "image/jpeg,image/png,image/webp"} multiple={format === "image"} onChange={(event) => chooseFiles(event.target.files)} className="mt-2 w-full text-sm" />
            </label>
          )}
          {previews.length ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {previews.map((item) => item.video
                ? <video key={item.key} src={item.url} className="aspect-video w-full bg-beige object-cover" />
                : <img key={item.key} src={item.url} alt="" className="aspect-square w-full object-cover" />)}
            </div>
          ) : null}
          <label className="text-sm text-forest">City
            <input value={city} maxLength={60} onChange={(event) => setCity(event.target.value)} className="mt-2 w-full border border-beige bg-white px-3 py-3" />
          </label>
          <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={showName} onChange={(event) => setShowName(event.target.checked)} /> Show my name</label>
          <label className="flex items-center gap-2 text-sm text-forest"><input type="checkbox" checked={showCity} onChange={(event) => setShowCity(event.target.checked)} /> Show my city</label>
          {message ? <p className="text-sm text-forest">{message}</p> : null}
          <button className="w-fit bg-forest px-4 py-3 text-[0.72rem] uppercase tracking-[0.16em] text-cream">Submit review</button>
        </form>
      )}
    </article>
  );
}
