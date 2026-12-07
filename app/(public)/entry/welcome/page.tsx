"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { ButtonLink } from "@/components/Button";
import { Card } from "@/components/Card";
import { Footer } from "@/components/Footer";
import { LanguageToggle } from "@/components/LanguageToggle";

export default function WelcomePage() {
  const { t } = useI18n();
  const router = useRouter();
  const [outsideTelegram, setOutsideTelegram] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem("tonle_consent") === "1") {
        router.replace("/home");
        return;
      }
    } catch {}
    setOutsideTelegram(
      typeof window !== "undefined" && !window.Telegram?.WebApp?.initData
    );
  }, [router]);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-screen-sm items-center justify-end px-4 py-3">
        <LanguageToggle />
      </header>
      <main className="mx-auto flex w-full max-w-screen-sm flex-1 flex-col justify-center gap-6 px-6 py-10">
        <div>
          <p className="font-accent text-base italic text-bronze">Tonle</p>
          <h1 className="text-3xl font-semibold text-forest">{t("entry.welcome")}</h1>
        </div>
        <Card>
          <p className="text-sm leading-relaxed text-obsidian">
            {t("entry.welcomeBody")}
          </p>
        </Card>
        <div className="flex flex-col gap-3">
          <ButtonLink href="/entry/join">{t("entry.joinGroup")}</ButtonLink>
          <ButtonLink href="/entry/create" variant="secondary">
            {t("entry.createGroup")}
          </ButtonLink>
        </div>
        {outsideTelegram && (
          <p className="pt-4 text-center text-xs text-obsidian/60">
            Testing in a browser?{" "}
            <Link href="/dev-login" className="underline text-forest">
              Dev login
            </Link>
          </p>
        )}
      </main>
      <Footer />
    </div>
  );
}
