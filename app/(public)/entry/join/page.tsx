"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Button } from "@/components/Button";
import { Footer } from "@/components/Footer";
import { LanguageToggle } from "@/components/LanguageToggle";

export default function JoinPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [code, setCode] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // Phase 2 will validate this on the server. For now, show the home screen.
    router.push("/home");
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
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="tap rounded-card border border-stone bg-ivory px-4 text-2xl tracking-[0.3em]"
            placeholder="A1B2C3"
            aria-label={t("entry.joinByCode")}
          />
          <p className="text-xs text-obsidian/60">{t("entry.codeHint")}</p>
          <Button type="submit" disabled={code.length < 6}>
            {t("common.continue")}
          </Button>
        </form>
      </main>
      <Footer />
    </div>
  );
}
