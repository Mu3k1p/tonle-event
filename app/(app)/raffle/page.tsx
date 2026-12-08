"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Badge, EmptyState, useToast } from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Winner = { id: string; name: string; username: string | null } | null;

export default function RafflePage() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [working, setWorking] = useState(false);
  const [winner, setWinner] = useState<Winner>(null);
  const [count, setCount] = useState<number | null>(null);

  async function draw() {
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const res = await postJson("/api/raffle/draw", { initData });
    setWorking(false);
    if (res.status === 403) {
      toast.show("danger", t("raffle.forbidden"));
      return;
    }
    if (!res.ok) {
      toast.show("danger", t("raffle.failed"));
      return;
    }
    const { winner: w, ticket_count } = (await res.json()) as {
      winner: Winner;
      ticket_count: number;
    };
    setWinner(w);
    setCount(ticket_count);
    if (w) toast.show("success", t("raffle.drawn"));
  }

  return (
    <Shell title={t("raffle.title")} sync="synced">
      <Card>
        <p className="text-sm text-obsidian">{t("raffle.howItWorks")}</p>
        <div className="mt-4">
          <Button onClick={draw} disabled={working}>
            {working ? t("raffle.drawing") : t("raffle.drawCta")}
          </Button>
        </div>
      </Card>

      {winner && (
        <Card className="border-forest bg-forest/5 shadow-e2">
          <div className="flex items-center gap-2">
            <p className="text-xs uppercase tracking-wider text-forest">
              {t("raffle.winnerLabel")}
            </p>
            <Badge tone="forest">{t("raffle.winnerLabel")}</Badge>
          </div>
          <h2 className="mt-1 text-2xl font-semibold text-forest">
            {winner.name}
          </h2>
          {winner.username && (
            <p className="mt-1 text-sm text-obsidian/70">@{winner.username}</p>
          )}
          {count !== null && (
            <p className="mt-2 text-xs text-obsidian/60">
              {t("raffle.fromTickets", { count })}
            </p>
          )}
        </Card>
      )}

      {winner === null && count === 0 && (
        <EmptyState title={t("raffle.noTickets")} body={t("raffle.noTicketsBody")} />
      )}

      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>
    </Shell>
  );
}
