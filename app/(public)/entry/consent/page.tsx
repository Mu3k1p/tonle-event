"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Footer } from "@/components/Footer";

export default function ConsentPage() {
  const { t } = useI18n();
  const router = useRouter();

  useEffect(() => {
    try {
      if (localStorage.getItem("tonle_consent") === "1") {
        router.replace("/home");
      }
    } catch {}
  }, [router]);

  function accept() {
    document.cookie = `tonle_consent=1; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    try {
      localStorage.setItem("tonle_consent", "1");
    } catch {}
    router.push("/home");
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-screen-sm flex-1 flex-col justify-center gap-6 px-6 py-10">
        <h1 className="text-center text-2xl font-semibold text-forest">
          {t("entry.consent")}
        </h1>
        <Card>
          <p className="text-sm leading-relaxed text-obsidian">
            {t("entry.consentBody")}
          </p>
        </Card>
        <Button onClick={accept}>{t("common.agree")}</Button>
      </main>
      <Footer />
    </div>
  );
}
