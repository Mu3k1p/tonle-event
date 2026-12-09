import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";

const base =
  "tap inline-flex items-center justify-center rounded-card px-5 text-base font-medium transition-[background-color,transform] duration-fast active:scale-[0.97] disabled:opacity-60 disabled:active:scale-100";

const styles: Record<Variant, string> = {
  primary: "bg-british text-ivory hover:bg-forest",
  secondary: "border border-forest bg-ivory text-forest hover:bg-stone/50",
  ghost: "text-forest underline-offset-4 hover:underline"
};

type BaseProps = {
  variant?: Variant;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  className = "",
  children,
  ...rest
}: BaseProps & ComponentPropsWithoutRef<"button">) {
  return (
    <button {...rest} className={`${base} ${styles[variant]} ${className}`}>
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  className = "",
  href,
  children
}: BaseProps & { href: string; className?: string }) {
  return (
    <Link href={href} className={`${base} ${styles[variant]} ${className}`}>
      {children}
    </Link>
  );
}
