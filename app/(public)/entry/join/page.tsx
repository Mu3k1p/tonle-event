"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Button } from "@/components/Button";
import { Footer } from "@/components/Footer";
import { LanguageToggle } from "@/components/LanguageToggle";
import { getTelegramInitData } from "@/lib/telegram/client";

type ErrorKey =
  | "noTelegram"
  | "codeNotFound"
  | "revoked"
  | "failed"
  | null;

export default function JoinPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<ErrorKey>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const initData = getTelegramInitData();
    if (!initData) {
      setError("noTelegram");
      return;
    }

    setWorking(true);
    try {
      const res = await fetch("/api/workspaces/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData, code })
      });
      if (res.ok) {
        router.push("/home");
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 404 || body.error === "code_not_found") {
        setError("codeNotFound");
      } else if (body.error === "membership_revoked") {
        setError("revoked");
      } else {
        setError("failed");
      }
    } catch {
      setError("failed");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-screen-sm items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="tap text-sm text-forest"
        >
          {t("common.back")}
        </button>
        <LanguageToggle />
      </header>
      <main className="mx-auto flex w-full max-w-screen-sm flex-1 flex-col gap-6 px-6 py-6">
        <h1 className="text-2xl font-semibold text-forest">
          {t("entry.joinByCode")}
        </h1>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <input
            inputMode="text"
            autoCapitalize="characters"
            maxLength={6}
            value={code}
            onChange={(e) =>
              setCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ""))
            }
            className="tap rounded-card border border-stone bg-ivory px-4 text-2xl tracking-[0.3em]"
            placeholder="A1B2C3"
            aria-label={t("entry.joinByCode")}
            disabled={working}
          />
          <p className="text-xs text-obsidian/60">{t("entry.codeHint")}</p>
          {error && (
            <p className="text-sm text-bronze" role="alert">
              {error === "noTelegram"
                ? t("join.noTelegram")
                : error === "codeNotFound"
                  ? t("join.codeNotFound")
                  : error === "revoked"
                    ? t("join.revoked")
                    : t("join.failed")}
            </p>
          )}
          <Button type="submit" disabled={code.length < 6 || working}>
            {working ? t("join.working") : t("common.continue")}
          </Button>
        </form>
      </main>
      <Footer />
    </div>
  );
}
