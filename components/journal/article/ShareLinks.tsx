"use client";

import { useState } from "react";

export function ShareLinks({ url, title, labels }: { url: string; title: string; labels: { share: string; copy: string; copied: string } }) {
  const [copied, setCopied] = useState(false);
  const enc = encodeURIComponent;
  const links = [
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { name: "Telegram", href: `https://t.me/share/url?url=${enc(url)}&text=${enc(title)}` },
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { name: "X", href: `https://x.com/intent/post?url=${enc(url)}&text=${enc(title)}` }
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-5">
      <span className="text-[13px] text-obsidian/75">{labels.share}</span>
      {links.map((l) => (
        <a key={l.name} href={l.href} target="_blank" rel="noopener noreferrer"
          className="flex min-h-[44px] items-center text-[15px] text-british"><span className="jn-underline">{l.name}</span></a>
      ))}
      <button type="button" onClick={async () => { await navigator.clipboard?.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }}
        className="min-h-[44px] text-[15px] text-british underline underline-offset-4">
        {copied ? labels.copied : labels.copy}
      </button>
    </div>
  );
}
