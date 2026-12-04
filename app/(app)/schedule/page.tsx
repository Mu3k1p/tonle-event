"use client";

import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";

export default function SchedulePage() {
  const { t } = useI18n();
  return (
    <Shell title={t("schedule.title")} sync="synced">
      <Card>
        <p className="text-sm leading-relaxed text-obsidian">
          {t("schedule.empty")}
        </p>
      </Card>
    </Shell>
  );
}
