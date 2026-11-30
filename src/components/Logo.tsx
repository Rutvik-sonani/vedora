import Image from "next/image";
import Link from "next/link";

const sizes = {
  header: "h-14 w-14 sm:h-16 sm:w-16",
  footer: "h-24 w-24",
} as const;

export function Logo({ size = "header" }: { size?: keyof typeof sizes }) {
  return (
    <Image
      src="/brand/logo.png"
      alt="VEDORA Crunchy Food"
      width={500}
      height={500}
      priority={size === "header"}
      className={`${sizes[size]} object-contain`}
    />
  );
}

export function LogoLink({ size = "header" }: { size?: keyof typeof sizes }) {
  return (
    <Link href="/" aria-label="VEDORA CRUNCHY FOOD LLP, home" className="inline-flex shrink-0">
      <Logo size={size} />
    </Link>
  );
}
