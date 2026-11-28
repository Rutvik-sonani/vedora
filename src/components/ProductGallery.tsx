"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

type GalleryImage = { url: string; alt: string };

export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const photos = images.length ? images : [{ url: "/images/dried-bowl.jpg", alt: name }];
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const current = photos[Math.min(active, photos.length - 1)];

  useEffect(() => {
    if (photos.length < 2 || open || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % photos.length), 4500);
    return () => window.clearInterval(timer);
  }, [open, paused, photos.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowRight") setActive((index) => (index + 1) % photos.length);
      if (event.key === "ArrowLeft") setActive((index) => (index - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, photos.length]);

  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <button type="button" onClick={() => setOpen(true)} className="relative block aspect-[3/2] w-full overflow-hidden bg-beige" aria-label={`View larger photo of ${name}`}>
        <Image src={current.url} alt={current.alt} fill priority className="object-cover" sizes="(max-width: 1024px) 100vw, 50vw" />
      </button>
      {photos.length > 1 ? (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {photos.map((photo, index) => (
            <button
              key={`${photo.url}-${index}`}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show photo ${index + 1}`}
              aria-current={index === active ? "true" : undefined}
              className={cn("relative aspect-square overflow-hidden bg-beige", index === active ? "ring-2 ring-gold" : "")}
            >
              <Image src={photo.url} alt={photo.alt} fill className="object-cover" sizes="120px" />
            </button>
          ))}
        </div>
      ) : null}
      {open ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-forest/80 p-4" role="dialog" aria-modal="true" aria-label={`${name} photo`}>
          <button type="button" onClick={() => setOpen(false)} className="absolute right-4 top-4 inline-flex h-11 w-11 items-center justify-center border border-cream/40 text-cream" aria-label="Close photo">
            <X strokeWidth={1.25} />
          </button>
          <div className="relative h-[min(80vh,820px)] w-full max-w-4xl">
            <Image src={current.url} alt={current.alt} fill className="object-contain" sizes="100vw" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
