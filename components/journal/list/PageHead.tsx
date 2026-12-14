import type { ReactNode } from "react";

export function PageHead({ eyebrow, title, lead, children }: { eyebrow?: string; title: string; lead?: string; children?: ReactNode }) {
  return (
    <header className="relative isolate overflow-hidden rounded-[1.5rem] bg-forest px-6 py-10 text-ivory shadow-e2 sm:px-10 sm:py-12">
      <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.07] [background-image:repeating-linear-gradient(115deg,#F5F1E8_0_1px,transparent_1px_28px)]" />
      <div aria-hidden className="absolute -right-16 -top-16 -z-10 h-56 w-56 rounded-full bg-bronze/30 blur-3xl" />
      {eyebrow && <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-bronze">{eyebrow}</p>}
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{title}</h1>
      {lead && <p className="mt-2 max-w-2xl text-sm text-ivory/70 sm:text-base">{lead}</p>}
      {children}
    </header>
  );
}
