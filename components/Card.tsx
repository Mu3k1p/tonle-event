import type { ReactNode } from "react";

export function Card({
  children,
  className = ""
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-card border border-stone bg-ivory p-5 shadow-sm ${className}`}
    >
      {children}
    </section>
  );
}
