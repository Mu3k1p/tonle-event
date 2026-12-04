"use client";

import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";

export default function HomePage() {
  const { t } = useI18n();
  return (
    <Shell title={t("home.title")} sync="synced">
      <Card>
        <p className="text-sm text-obsidian/70">{t("home.greeting")}</p>
        <h2 className="mt-1 text-xl font-semibold text-forest">Tonle Events</h2>
        <p className="mt-3 text-sm leading-relaxed text-obsidian">
          {t("home.stopPlaceholder")}
        </p>
        <div className="mt-4">
          <Button>{t("home.checkInCta")}</Button>
        </div>
      </Card>
      <Card>
        <p className="text-sm leading-relaxed text-obsidian">
          {t("home.emptyHint")}
        </p>
      </Card>
    </Shell>
  );
}
