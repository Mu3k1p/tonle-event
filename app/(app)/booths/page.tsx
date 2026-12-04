"use client";

import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";

export default function BoothsPage() {
  const { t } = useI18n();
  return (
    <Shell title={t("booths.title")} sync="synced">
      <Card>
        <p className="text-sm leading-relaxed text-obsidian">
          {t("booths.empty")}
        </p>
      </Card>
    </Shell>
  );
}
