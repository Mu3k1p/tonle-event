"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData } from "@/lib/telegram/client";

type Entry = {
  check_in_id: string;
  checked_in_at: string;
  user: { id: string; name: string; username: string | null } | null;
};

export default function RosterPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [stopName, setStopName] = useState<string | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "empty" | "forbidden">(
    "loading"
  );

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    setState("loading");
    const res = await fetch("/api/stops/roster", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData })
    });
    if (res.status === 403) {
      setState("forbidden");
      return;
    }
    if (!res.ok) {
      setState("empty");
      return;
    }
    const { stop, checked_in } = (await res.json()) as {
      stop: { name: string } | null;
      checked_in: Entry[];
    };
    setStopName(stop?.name ?? null);
    setEntries(checked_in);
    setState(checked_in.length === 0 ? "empty" : "idle");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Shell title={t("roster.title")} sync="synced">
      {state === "forbidden" && (
        <Card>
          <p className="text-sm text-obsidian">{t("roster.forbidden")}</p>
        </Card>
      )}
      {state !== "forbidden" && (
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-obsidian/50">
                {t("roster.atStop")}
              </p>
              <h3 className="mt-1 text-lg font-semibold text-forest">
                {stopName ?? t("roster.noStop")}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => void load()}
              className="tap text-sm text-forest"
            >
              {t("common.retry")}
            </button>
          </div>
          <p className="mt-2 text-sm text-obsidian/70">
            {t("roster.count", { count: entries.length })}
          </p>
        </Card>
      )}
      {state === "empty" && stopName && (
        <Card>
          <p className="text-sm text-obsidian">{t("roster.empty")}</p>
        </Card>
      )}
      {entries.map((e) => (
        <Card key={e.check_in_id}>
          <p className="text-sm font-medium text-obsidian">
            {e.user?.name ?? t("roster.unknown")}
          </p>
          {e.user?.username && (
            <p className="text-xs text-obsidian/60">@{e.user.username}</p>
          )}
          <p className="mt-1 text-xs text-obsidian/60">
            {new Date(e.checked_in_at).toLocaleString()}
          </p>
        </Card>
      ))}
      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>
    </Shell>
  );
}
