"use client";

import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const router = useRouter();

  async function signOut() {
    try {
      localStorage.removeItem("tonle_dev_id");
      localStorage.removeItem("tonle_dev_name");
      localStorage.removeItem("tonle_dev_flag");
    } catch {}
    document.cookie = "tonle_dev_id=; path=/; max-age=0";
    document.cookie = "tonle_dev_name=; path=/; max-age=0";
    await fetch("/api/dev-login", { method: "DELETE" }).catch(() => {});
    router.replace("/dev-login");
  }

  return (
    <Shell title={t("settings.title")}>
      <Card>
        <h2 className="text-base font-semibold text-forest">
          {t("settings.language")}
        </h2>
        <div className="mt-3 flex gap-2">
          <Button
            variant={lang === "km" ? "primary" : "secondary"}
            onClick={() => setLang("km")}
          >
            ខ្មែរ
          </Button>
          <Button
            variant={lang === "en" ? "primary" : "secondary"}
            onClick={() => setLang("en")}
          >
            English
          </Button>
        </div>
      </Card>
      <Card>
        <h2 className="text-base font-semibold text-forest">
          {t("settings.account")}
        </h2>
        <p className="mt-2 text-sm text-obsidian/70">
          {t("settings.signOutHint")}
        </p>
        <div className="mt-3">
          <Button variant="secondary" onClick={signOut}>
            {t("settings.signOut")}
          </Button>
        </div>
      </Card>
    </Shell>
  );
}
