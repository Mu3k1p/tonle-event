"use client";

// Small shared pieces for dashboard screens, in TONLE colours.
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { STATUS_LABEL, STATUS_STYLE, useT } from "@/lib/journal/dash-i18n";

export function Panel({ title, children, actions, className = "" }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white p-5 shadow-e1 ring-1 ring-stone/60 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-sm font-extrabold text-obsidian">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

type BtnKind = "primary" | "secondary" | "ghost" | "danger" | "bronze";
const BTN: Record<BtnKind, string> = {
  primary: "bg-forest text-ivory hover:bg-british",
  bronze: "bg-bronze text-ivory hover:bg-[#8f6234]",
  secondary: "border border-stone bg-white text-obsidian hover:border-forest/40 hover:text-forest",
  ghost: "text-obsidian/70 hover:bg-stone/40 hover:text-forest",
  danger: "border border-danger/30 bg-white text-danger hover:bg-danger-soft"
};

export function Btn({ kind = "secondary", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind }) {
  return <button type="button" {...rest} className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-pill px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${BTN[kind]} ${className}`} />;
}

export function Field({ label, hint, error, children, count }: { label: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode; count?: [number, number] }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-2 text-xs font-bold text-obsidian/80">
        <span>{label}</span>
        {count && <span className={`font-normal ${count[0] > count[1] ? "text-danger" : "text-obsidian/40"}`}>{count[0]}/{count[1]}</span>}
      </span>
      {children}
      {hint && !error && <span className="text-[11px] text-obsidian/50">{hint}</span>}
      {error && <span className="text-[11px] font-semibold text-danger">{error}</span>}
    </label>
  );
}

const INPUT = "w-full rounded-xl border border-stone bg-white px-3 py-2 text-sm text-obsidian placeholder:text-obsidian/35 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15";
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${INPUT} ${props.className ?? ""}`} />;
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${INPUT} ${props.className ?? ""}`} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${INPUT} ${props.className ?? ""}`} />;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-obsidian">
      <span>{label}</span>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-forest" : "bg-stone"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </label>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const t = useT();
  return <span className={`inline-flex rounded-pill px-2.5 py-0.5 text-[11px] font-bold ${STATUS_STYLE[status] ?? ""}`}>{STATUS_LABEL[status] ? t(STATUS_LABEL[status]) : status}</span>;
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "success" | "warning"; children: ReactNode }) {
  const style = { info: "bg-info-soft text-info", error: "bg-danger-soft text-danger", success: "bg-success-soft text-success", warning: "bg-warning-soft text-warning" }[kind];
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${style}`}>{children}</div>;
}

export function PageTitle({ title, lead, actions }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold text-obsidian">{title}</h1>
        {lead && <p className="mt-1 text-sm text-obsidian/60">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** POST JSON to a Journal API route; returns status and parsed body. */
export async function api<T = Record<string, unknown>>(path: string, body: unknown): Promise<{ ok: boolean; status: number; data: T & { error?: string; message?: string; missing?: string[]; messages?: string[] } }> {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return { ok: false, status: 0, data: { error: "network" } as T & { error: string } };
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
