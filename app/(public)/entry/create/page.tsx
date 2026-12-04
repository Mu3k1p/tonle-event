"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Footer } from "@/components/Footer";
import { LanguageToggle } from "@/components/LanguageToggle";

export default function CreatePage() {
  const { t } = useI18n();
  const router = useRouter();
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
          {t("entry.createGroup")}
        </h1>
        <Card>
          <p className="text-sm leading-relaxed text-obsidian">
            Group creation opens in Phase 1, once workspaces and roles are wired.
            Tonight it is the shell only.
          </p>
        </Card>
        <Button onClick={() => router.push("/home")}>
          {t("common.continue")}
        </Button>
      </main>
      <Footer />
    </div>
  );
}
