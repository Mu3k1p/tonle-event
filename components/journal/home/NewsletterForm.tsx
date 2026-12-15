"use client";

import { useState } from "react";

type Labels = { title: string; lead: string; emailLabel: string; placeholder: string; subscribe: string; thanks: string; failed: string };

export function NewsletterForm({ labels, lang = "km" }: { labels: Labels; lang?: "km" | "en" }) {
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
    <section id="newsletter" aria-labelledby="journal-newsletter-title" className="scroll-mt-20">
      <h2 id="journal-newsletter-title" className={`text-2xl text-obsidian ${lang === "km" ? "font-khmer leading-[1.55]" : "font-semibold tracking-[-0.025em]"}`}>{labels.title}</h2>
      <p className="mt-2 max-w-[46ch] text-[15px] leading-relaxed text-obsidian/80">{labels.lead}</p>
      {state === "done" ? (
        <p role="status" className="jn-enter mt-6 border-b border-british pb-3 text-base text-british">{labels.thanks}</p>
      ) : (
        <form onSubmit={submit} className="relative mt-5 flex items-stretch border-b border-obsidian transition-colors focus-within:border-british">
          <label htmlFor="journal-newsletter-email" className="sr-only">{labels.emailLabel}</label>
          {/* Hidden from people; bots fill it in and are ignored. */}
          <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 opacity-0" />
          <input id="journal-newsletter-email" name="email" type="email" required autoComplete="email" placeholder={labels.placeholder}
            className="min-h-[48px] min-w-0 flex-1 bg-transparent text-base text-obsidian placeholder:text-obsidian/55 focus:outline-none" />
          <button type="submit" disabled={state === "working"} className="jn-press min-h-[48px] shrink-0 bg-british px-6 text-[15px] text-ivory hover:bg-forest disabled:opacity-60">
            {labels.subscribe}
          </button>
        </form>
      )}
      {state === "failed" && <p role="alert" className="mt-2 text-sm text-danger">{labels.failed}</p>}
    </section>
  );
}
