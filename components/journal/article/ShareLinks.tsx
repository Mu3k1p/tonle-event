"use client";

import { useState } from "react";

export function ShareLinks({ url, title, labels }: { url: string; title: string; labels: { share: string; copy: string; copied: string } }) {
  const [copied, setCopied] = useState(false);
  const enc = encodeURIComponent;
  const links = [
    { name: "Facebook", short: "f", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { name: "Telegram", short: "tg", href: `https://t.me/share/url?url=${enc(url)}&text=${enc(title)}` },
    { name: "LinkedIn", short: "in", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { name: "X", short: "x", href: `https://x.com/intent/post?url=${enc(url)}&text=${enc(title)}` }
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold uppercase tracking-wider text-obsidian/50">{labels.share}</span>
      {links.map((l) => (
        <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer" aria-label={l.name}
          className="grid h-9 w-9 place-items-center rounded-full border border-stone bg-white text-xs font-bold text-forest hover:border-forest/40">{l.short}</a>
      ))}
      <button type="button" onClick={async () => { await navigator.clipboard?.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }}
        className="rounded-pill border border-stone bg-white px-3 py-2 text-xs font-semibold text-forest hover:border-forest/40">
        {copied ? labels.copied : labels.copy}
      </button>
    </div>
  );
}
