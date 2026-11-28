export function BotanicalDecor() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg className="float-slow absolute -left-20 top-6 h-32 w-32 text-leaf/20" viewBox="0 0 80 120">
        <path d="M40 112C18 78 8 46 14 16c22 8 34 36 26 96Z" fill="currentColor" />
        <path d="M40 112c20-34 38-58 52-70-8 28-24 52-52 70Z" fill="currentColor" opacity="0.65" />
      </svg>
      <svg className="float-slower absolute right-[8%] top-16 h-24 w-24 text-gold/25" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="28" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M40 58C28 44 24 30 28 18c10 6 16 18 12 40Z" fill="currentColor" />
      </svg>
      <svg className="float-slow absolute bottom-10 right-[38%] hidden h-28 w-28 text-forest/10 lg:block" viewBox="0 0 80 120">
        <path d="M40 110C62 74 70 40 62 12 40 24 28 58 40 110Z" fill="currentColor" />
      </svg>
    </div>
  );
}
