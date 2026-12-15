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
    <section className="flex max-w-xl flex-col items-start gap-4">
      <h1 className="jn-title text-4xl text-obsidian">{labels.title}</h1>
      {state === "done" || state === "already" ? (
        <p role="status" className="text-forest">{state === "already" && labels.already ? labels.already : labels.done}</p>
      ) : (
        <>
          <p className="text-obsidian/70">{labels.lead}</p>
          <button type="button" onClick={go} disabled={state === "working" || !token}
            className="jn-press min-h-[48px] bg-british px-7 text-[15px] text-ivory hover:bg-forest disabled:opacity-50">{labels.button}</button>
          {state === "failed" && <p role="alert" className="text-sm text-danger">{labels.failed}</p>}
        </>
      )}
      <a href="/journal" className="text-[15px] text-british underline underline-offset-4">TONLE JOURNAL</a>
    </section>
  );
}
