"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { testimonialsIntro, type Testimonial } from "@/data/testimonials";
import { cn } from "@/lib/cn";

const INTERVAL_MS = 6500;

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function GoldMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-gold" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2.4 14.1 8.7h6.6l-5.3 3.9 2 6.4L12 15.4 6.6 19l2-6.4-5.3-3.9h6.6L12 2.4Z"
      />
    </svg>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <p className="mt-5 flex items-center gap-1" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, index) => (
        <svg key={index} viewBox="0 0 24 24" className={cn("h-4 w-4", index < rating ? "text-gold" : "text-beige")} aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2.4 14.1 8.7h6.6l-5.3 3.9 2 6.4L12 15.4 6.6 19l2-6.4-5.3-3.9h6.6L12 2.4Z"
          />
        </svg>
      ))}
    </p>
  );
}

function TestimonialCard({ item }: { item: Testimonial }) {
  const images = (item.media ?? []).filter((media) => media.kind === "image");
  const video = (item.media ?? []).find((media) => media.kind === "video");
  const visual = item.format === "video" || (item.format !== "text" && video);
  const photo = item.format === "image" || (item.format !== "text" && item.format !== "video" && images.length > 0);
  return (
    <article className="flex h-full flex-col overflow-hidden border border-beige bg-white transition duration-500 hover:-translate-y-1 hover:shadow-[0_22px_40px_-30px_rgba(18,59,32,0.75)] motion-reduce:hover:translate-y-0">
      {visual && video ? (
        <video src={video.url} controls playsInline className="aspect-video w-full bg-forest object-cover" />
      ) : null}
      {photo && images.length ? (
        <div className={cn("grid bg-beige", images.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
          {images.slice(0, 4).map((media) => (
            <img key={media.url} src={media.url} alt="" className={cn("w-full object-cover", images.length > 1 ? "aspect-square" : "aspect-[4/3]")} />
          ))}
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-gold/70 bg-forest font-display text-lg text-cream">
            {initials(item.name)}
          </span>
          <div>
            <h3 className="font-display text-2xl text-forest">{item.name}</h3>
            {item.location ? <p className="text-sm text-ink/70">{item.location}</p> : null}
          </div>
        </div>
        <p className="mt-5 text-[0.68rem] font-medium uppercase tracking-[0.18em] text-gold">{item.division}</p>
        {item.title ? <p className="mt-3 text-forest">{item.title}</p> : null}
        {item.quote ? (
          <blockquote className={cn("mt-4 flex-1 leading-relaxed text-forest", photo || visual ? "text-sm text-ink/80" : "font-display text-lg italic")}>
            {photo || visual ? item.quote : (
              <>
                <span className="mr-1 text-gold" aria-hidden="true">“</span>
                {item.quote}
                <span className="ml-1 text-gold" aria-hidden="true">”</span>
              </>
            )}
          </blockquote>
        ) : <span className="flex-1" />}
        {typeof item.rating === "number" ? <Stars rating={item.rating} /> : null}
        {item.verifiedPurchase ? <p className="mt-4 text-[0.68rem] uppercase tracking-[0.16em] text-gold">Verified purchase</p> : null}
        {item.sample ? (
          <p className="mt-6 border-t border-beige pt-4 text-[0.68rem] uppercase tracking-[0.16em] text-forest/55">
            Sample preview
          </p>
        ) : null}
      </div>
    </article>
  );
}

export function TestimonialsSection({ stories }: { stories?: Testimonial[] }) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [perView, setPerView] = useState(1);
  const [paused, setPaused] = useState(false);
  const items = stories ?? [];
  const count = items.length;

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setPerView(query.matches ? 2 : 1);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reduceMotion || paused || count < 2) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, reduceMotion]);

  if (!count) return null;

  function step(direction: -1 | 1) {
    setIndex((current) => (current + direction + count) % count);
  }

  const visible = Array.from({ length: Math.min(perView, count) }, (_, offset) => items[(index + offset) % count]);
  const samples = items.some((item) => item.sample);

  return (
    <section id="testimonials" className="bg-cream py-12 sm:py-16" aria-labelledby="testimonials-heading">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-3xl text-center">
          <p className="flex flex-wrap items-center justify-center gap-2 text-[0.62rem] font-medium uppercase tracking-[0.14em] text-gold sm:gap-3 sm:text-[0.72rem] sm:tracking-[0.28em]">
            <span className="h-px w-8 bg-gold/70" aria-hidden="true" />
            <GoldMark />
            {testimonialsIntro.eyebrow}
            <GoldMark />
            <span className="h-px w-8 bg-gold/70" aria-hidden="true" />
          </p>
          <h2 id="testimonials-heading" className="mt-3 font-display text-3xl font-medium leading-tight text-forest sm:text-4xl">
            {testimonialsIntro.heading}
          </h2>
          <p className="mt-4 text-lg text-ink/75">{testimonialsIntro.subtitle}</p>
          {samples ? (
            <p className="mx-auto mt-6 max-w-2xl border border-gold/40 bg-white/70 px-4 py-3 text-sm leading-relaxed text-ink/70">
              {testimonialsIntro.sampleNotice}
            </p>
          ) : null}
        </div>

        <div
          className="relative mt-12"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
          }}
        >
          <div
            className="grid gap-6 lg:grid-cols-2"
            onPointerDown={(event) => {
              if (event.pointerType === "mouse" && event.button !== 0) return;
              event.currentTarget.dataset.startX = String(event.clientX);
            }}
            onPointerUp={(event) => {
              const start = Number(event.currentTarget.dataset.startX);
              delete event.currentTarget.dataset.startX;
              if (!Number.isFinite(start)) return;
              const delta = event.clientX - start;
              if (delta > 48) step(-1);
              if (delta < -48) step(1);
            }}
            onPointerCancel={(event) => {
              delete event.currentTarget.dataset.startX;
            }}
          >
            {visible.map((item) => (
              <TestimonialCard key={item.id} item={item} />
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2" role="group" aria-label="Testimonial navigation">
              <button
                type="button"
                onClick={() => step(-1)}
                className="inline-flex h-11 w-11 items-center justify-center border border-forest/20 text-forest transition hover:border-gold"
                aria-label="Previous testimonial"
              >
                <ChevronLeft strokeWidth={1.25} />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                className="inline-flex h-11 w-11 items-center justify-center border border-forest/20 text-forest transition hover:border-gold"
                aria-label="Next testimonial"
              >
                <ChevronRight strokeWidth={1.25} />
              </button>
            </div>
            <div className="flex items-center gap-2" role="group" aria-label="Choose a testimonial">
              {items.map((item, itemIndex) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Show testimonial from ${item.name}`}
                  aria-current={itemIndex === index ? "true" : undefined}
                  onClick={() => setIndex(itemIndex)}
                  className={cn("h-2.5 transition", itemIndex === index ? "w-8 bg-gold" : "w-2.5 bg-forest/20")}
                />
              ))}
            </div>
            <p className="text-[0.72rem] uppercase tracking-[0.16em] text-forest/60">From completed orders</p>
          </div>
        </div>
      </div>
    </section>
  );
}
