"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData, readyTelegram } from "@/lib/telegram/client";
import { enqueue, wireOnlineDrain } from "@/lib/offline/queue";
import type { Workspace } from "@/lib/workspaces/client";
import type { SyncState } from "@/components/SyncChip";

type State = "idle" | "loading" | "no-telegram" | "no-workspace" | "error";

export default function HomePage() {
  const { t } = useI18n();
  const router = useRouter();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [state, setState] = useState<State>("idle");
  const [sync, setSync] = useState<SyncState>("synced");
  const [checkingIn, setCheckingIn] = useState(false);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setState("no-telegram");
      return;
    }
    setState("loading");
    try {
      const res = await fetch("/api/workspaces/current", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData })
      });
      if (!res.ok) throw new Error(await res.text());
      const { workspace } = (await res.json()) as { workspace: Workspace | null };
      setWs(workspace);
      setState(workspace ? "idle" : "no-workspace");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    readyTelegram();
    wireOnlineDrain();
    void load();
  }, [load]);

  async function checkIn() {
    const initData = getTelegramInitData();
    if (!initData || !ws) return;
    setCheckingIn(true);
    setSync("uploading");
    const result = await enqueue("/api/check-ins/create", { initData });
    setCheckingIn(false);
    if (result.ok) {
      setSync("synced");
      await load();
    } else if (!result.response) {
      setSync("saved");
    } else {
      setSync("synced");
    }
  }

  if (state === "no-workspace") {
    return (
      <Shell title={t("home.title")} sync={sync}>
        <Card>
          <h2 className="text-lg font-semibold text-forest">
            {t("home.noWorkspaceTitle")}
          </h2>
          <p className="mt-2 text-sm text-obsidian">{t("home.emptyHint")}</p>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => router.push("/entry/join")}>
              {t("entry.joinGroup")}
            </Button>
            <Button onClick={() => router.push("/entry/create")}>
              {t("entry.createGroup")}
            </Button>
          </div>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell title={ws?.name ?? t("home.title")} sync={sync}>
      {state === "no-telegram" && (
        <Card>
          <p className="text-sm text-obsidian">{t("home.noTelegram")}</p>
        </Card>
      )}

      {state === "error" && (
        <Card>
          <p className="text-sm text-obsidian">{t("home.sessionError")}</p>
          <div className="mt-3">
            <Button onClick={() => void load()}>{t("common.retry")}</Button>
          </div>
        </Card>
      )}

      {ws && (
        <>
          <Card>
            <p className="text-sm text-obsidian/70">{t("home.greeting")}</p>
            <h2 className="mt-1 text-xl font-semibold text-forest">{ws.name}</h2>
            <p className="mt-1 text-sm text-obsidian/70">
              {t("home.memberCount", { count: ws.member_count })}
              <span className="mx-2 text-obsidian/30">·</span>
              <span className="font-mono tracking-widest">{ws.join_code}</span>
            </p>
          </Card>

          {ws.latest_announcement && (
            <Card className="border-forest/30 bg-forest/5">
              <p className="text-xs uppercase tracking-wider text-forest">
                {t("home.announcement")}
              </p>
              <p className="mt-1 text-sm text-obsidian">
                {ws.latest_announcement.body}
              </p>
            </Card>
          )}

          <Card>
            {ws.current_stop ? (
              <>
                <p className="text-xs uppercase tracking-wider text-obsidian/50">
                  {t("home.currentStop")}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-forest">
                  {ws.current_stop.name}
                </h3>
                {ws.current_stop.description && (
                  <p className="mt-2 text-sm text-obsidian">
                    {ws.current_stop.description}
                  </p>
                )}
                {ws.current_stop.address && (
                  <p className="mt-1 text-xs text-obsidian/60">
                    {ws.current_stop.address}
                  </p>
                )}
                <div className="mt-4">
                  {ws.current_stop.checked_in ? (
                    <Button
                      onClick={() =>
                        router.push(`/feedback?stop=${ws.current_stop!.id}`)
                      }
                    >
                      {t("home.giveFeedback")}
                    </Button>
                  ) : (
                    <Button onClick={checkIn} disabled={checkingIn}>
                      {checkingIn ? t("home.checkingIn") : t("home.checkInCta")}
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-obsidian">
                  {ws.role === "owner" || ws.role === "organizer"
                    ? t("home.noStopOrganizer")
                    : t("home.noStopAttendee")}
                </p>
                {(ws.role === "owner" || ws.role === "organizer") && (
                  <div className="mt-3">
                    <Button onClick={() => router.push("/schedule")}>
                      {t("home.manageStops")}
                    </Button>
                  </div>
                )}
              </>
            )}
          </Card>

          {(ws.role === "stop_lead" ||
            ws.role === "crew" ||
            ws.role === "organizer" ||
            ws.role === "owner") && (
            <Card>
              <p className="text-sm font-semibold text-forest">
                {t("home.staffTools")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => router.push("/roster")}>
                  {t("home.viewRoster")}
                </Button>
                {(ws.role === "organizer" || ws.role === "owner") && (
                  <>
                    <Button onClick={() => router.push("/manage")}>
                      {t("home.manageTeam")}
                    </Button>
                    <Button onClick={() => router.push("/broadcast")}>
                      {t("home.broadcast")}
                    </Button>
                    <Button onClick={() => router.push("/raffle")}>
                      {t("home.raffle")}
                    </Button>
                  </>
                )}
              </div>
            </Card>
          )}

          {ws.role === "sponsor" && (
            <Card>
              <p className="text-sm text-obsidian">{t("home.sponsorHint")}</p>
              <div className="mt-3">
                <Button onClick={() => router.push("/sponsor")}>
                  {t("home.viewReport")}
                </Button>
              </div>
            </Card>
          )}
        </>
      )}
    </Shell>
  );
}
