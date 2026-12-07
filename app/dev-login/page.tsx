"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Footer } from "@/components/Footer";

export default function DevLoginPage() {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [name, setName] = useState("");
  const [id, setId] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Remember the dev user across login/logout so the same account comes back.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedId = window.localStorage.getItem("tonle_dev_id");
    const savedName = window.localStorage.getItem("tonle_dev_name");
    if (savedId) setId(savedId);
    else setId(String(Math.floor(Math.random() * 1_000_000) + 1));
    if (savedName) setName(savedName);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setWorking(true);
    const res = await fetch("/api/dev-login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        secret,
        telegramId: Number(id),
        firstName: name.trim()
      })
    });
    setWorking(false);
    if (res.ok) {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("tonle_dev_authed", "1");
        window.localStorage.setItem("tonle_dev_id", id);
        window.localStorage.setItem("tonle_dev_name", name.trim());
      }
      router.push("/home");
      return;
    }
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    setError(body.error ?? "failed");
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-screen-sm flex-1 flex-col gap-4 px-6 py-6">
        <h1 className="text-2xl font-semibold text-forest">Dev login</h1>
        <p className="text-sm text-obsidian/70">
          Browser access for developers. Needs DEV_SECRET set on the server.
        </p>
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <label className="text-sm text-obsidian">
              DEV_SECRET
              <input
                type="password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                required
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
              />
            </label>
            <label className="text-sm text-obsidian">
              Your name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={80}
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
              />
            </label>
            <label className="text-sm text-obsidian">
              A pretend Telegram id (any number)
              <input
                type="number"
                value={id}
                onChange={(e) => setId(e.target.value)}
                required
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
              />
            </label>
            {error && (
              <p className="text-sm text-bronze" role="alert">
                {error === "dev_disabled"
                  ? "DEV_SECRET is not set on the server."
                  : error === "bad_secret"
                    ? "Wrong secret."
                    : "Could not sign in. Try again."}
              </p>
            )}
            <Button type="submit" disabled={!secret || !name.trim() || !id || working}>
              {working ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
