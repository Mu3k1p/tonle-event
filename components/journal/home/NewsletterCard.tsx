"use client";

import { useState } from "react";

type Labels = { title: string; lead: string; emailLabel: string; placeholder: string; subscribe: string; thanks: string; failed: string };

export function NewsletterCard({ labels, lang = "km" }: { labels: Labels; lang?: "km" | "en" }) {
  const [state, setState] = useState<"idle" | "working" | "done" | "failed">("idle");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "");
    const company = String(form.get("company") ?? "");
    setState("working");
    const res = await fetch("/api/journal/newsletter/subscribe", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, company, lang })
    }).catch(() => null);
    setState(res?.ok ? "done" : "failed");
  }
  return (
    <section className="relative overflow-hidden rounded-[1.25rem] bg-gradient-to-br from-forest to-british p-5 text-ivory shadow-e2">
      <div aria-hidden className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-bronze/25 blur-2xl" />
      <h2 className="relative text-base font-extrabold">{labels.title}</h2>
      <p className="relative mt-1 text-xs text-ivory/70">{labels.lead}</p>
      {state === "done" ? (
        <p role="status" className="relative mt-4 text-sm font-semibold text-ivory">{labels.thanks}</p>
      ) : (
        <form onSubmit={submit} className="relative mt-4 flex items-center gap-2 rounded-pill bg-ivory/10 p-1 ring-1 ring-ivory/20 focus-within:ring-ivory/60">
          <label htmlFor="journal-newsletter-email" className="sr-only">{labels.emailLabel}</label>
          {/* Hidden from people; bots fill it in and are ignored. */}
          <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
          <input id="journal-newsletter-email" name="email" type="email" required autoComplete="email" placeholder={labels.placeholder}
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-ivory placeholder:text-ivory/50 focus:outline-none" />
          <button type="submit" disabled={state === "working"}
            className="shrink-0 rounded-pill bg-ivory px-4 py-2 text-xs font-bold text-forest transition hover:bg-white disabled:opacity-60">
            {labels.subscribe}
          </button>
        </form>
      )}
      {state === "failed" && <p role="alert" className="relative mt-2 text-xs text-ivory/80">{labels.failed}</p>}
    </section>
  );
}
