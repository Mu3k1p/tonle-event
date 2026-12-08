"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Badge, EmptyState, SkeletonCard } from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type StopSummary = {
  stop_id: string;
  name: string;
  check_ins: number;
  feedback_count: number;
  average_rating: number | null;
  comments: { text: string; created_at: string }[];
};

export default function SponsorPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [rows, setRows] = useState<StopSummary[]>([]);
  const [state, setState] = useState<"loading" | "idle" | "empty" | "forbidden">(
    "loading"
  );

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await postJson("/api/feedback/summary", { initData });
    if (res.status === 403) {
      setState("forbidden");
      return;
    }
    if (!res.ok) {
      setState("empty");
      return;
    }
    const { per_stop } = (await res.json()) as { per_stop: StopSummary[] };
    setRows(per_stop);
    setState(per_stop.length === 0 ? "empty" : "idle");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === "loading") {
    return (
      <Shell title={t("sponsor.title")} sync="synced">
        <SkeletonCard />
        <SkeletonCard />
      </Shell>
    );
  }

  if (state === "forbidden") {
    return (
      <Shell title={t("sponsor.title")} sync="synced">
        <EmptyState title={t("sponsor.forbidden")} />
      </Shell>
    );
  }

  const totals = rows.reduce(
    (acc, r) => {
      acc.checkIns += r.check_ins;
      acc.feedback += r.feedback_count;
      return acc;
    },
    { checkIns: 0, feedback: 0 }
  );

  return (
    <Shell title={t("sponsor.title")} sync="synced">
      <Card>
        <p className="text-xs uppercase tracking-wider text-obsidian/50">
          {t("sponsor.overview")}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-4">
          <div>
            <p className="text-2xl font-semibold text-forest">{totals.checkIns}</p>
            <p className="text-xs text-obsidian/60">{t("sponsor.checkIns")}</p>
          </div>
          <div>
            <p className="text-2xl font-semibold text-forest">{totals.feedback}</p>
            <p className="text-xs text-obsidian/60">{t("sponsor.feedback")}</p>
          </div>
        </div>
      </Card>

      {state === "empty" && (
        <EmptyState title={t("sponsor.empty")} body={t("sponsor.emptyBody")} />
      )}

      {rows.map((r) => (
        <Card key={r.stop_id}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-semibold text-forest">{r.name}</h3>
            {r.average_rating !== null && (
              <Badge tone="forest">
                {r.average_rating.toFixed(1)} ★
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-obsidian/70">
            {t("sponsor.rowStat", {
              checkIns: r.check_ins,
              feedback: r.feedback_count
            })}
          </p>
          {r.comments.length > 0 && (
            <ul className="mt-3 space-y-2 border-l-2 border-stone pl-3">
              {r.comments.slice(0, 5).map((c, idx) => (
                <li key={idx} className="text-sm text-obsidian">
                  {c.text}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}

      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>
    </Shell>
  );
}
