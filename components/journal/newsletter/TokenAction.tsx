"use client";

import { useState } from "react";

type Labels = { title: string; lead: string; button: string; done: string; already?: string; failed: string };

// A page with one button that POSTs the token; used for confirm and unsubscribe.
export function TokenAction({ endpoint, token, labels }: { endpoint: string; token: string; labels: Labels }) {
  const [state, setState] = useState<"idle" | "working" | "done" | "already" | "failed">("idle");
  async function go() {
    setState("working");
    const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setState(!res?.ok ? "failed" : data.result === "already" ? "already" : "done");
  }
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-[1.5rem] bg-white px-6 py-12 text-center shadow-e2 ring-1 ring-stone/60">
      <h1 className="text-2xl font-extrabold text-obsidian">{labels.title}</h1>
      {state === "done" || state === "already" ? (
        <p role="status" className="text-forest">{state === "already" && labels.already ? labels.already : labels.done}</p>
      ) : (
        <>
          <p className="text-obsidian/70">{labels.lead}</p>
          <button type="button" onClick={go} disabled={state === "working" || !token}
            className="rounded-pill bg-forest px-6 py-3 text-sm font-bold text-ivory hover:bg-british disabled:opacity-50">{labels.button}</button>
          {state === "failed" && <p role="alert" className="text-sm text-danger">{labels.failed}</p>}
        </>
      )}
      <a href="/journal" className="text-sm font-semibold text-forest underline">TONLE JOURNAL</a>
    </section>
  );
}
