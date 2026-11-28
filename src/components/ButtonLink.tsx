import Link from "next/link";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "gold" | "light";

const styles: Record<Variant, string> = {
  primary: "bg-forest text-cream hover:bg-botanical",
  secondary: "border border-forest/30 bg-transparent text-forest hover:border-gold",
  gold: "bg-gold text-forest hover:bg-[#b4861c]",
  light: "border border-cream/50 bg-transparent text-cream hover:border-gold hover:text-gold",
};

export function ButtonLink({
  href,
  variant = "primary",
  children,
  className,
}: {
  href: string;
  variant?: Variant;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-12 items-center justify-center px-6 py-3 text-center text-[0.72rem] font-medium uppercase tracking-[0.16em] transition duration-300",
        styles[variant],
        className,
      )}
    >
      {children}
    </Link>
  );
}
