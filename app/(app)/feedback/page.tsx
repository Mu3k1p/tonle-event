"use client";

import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";

export default function FeedbackPage() {
  const { t } = useI18n();
  return (
    <Shell title={t("feedback.title")} sync="synced">
      <Card>
        <p className="text-sm leading-relaxed text-obsidian">
          {t("feedback.empty")}
        </p>
      </Card>
    </Shell>
  );
}
