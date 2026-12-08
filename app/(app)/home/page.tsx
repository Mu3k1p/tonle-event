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
import {
  getActiveWorkspaceId,
  setActiveWorkspaceId
} from "@/lib/workspaces/active";
import { postJson } from "@/lib/api/client";

type State = "idle" | "loading" | "no-telegram" | "no-workspace" | "error";

type Membership = {
  id: string;
  name: string;
  kind: string;
  join_code: string;
  role: string;
};

type InviteCode = { role: string; code: string };

export default function HomePage() {
  const { t } = useI18n();
  const router = useRouter();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [codes, setCodes] = useState<InviteCode[]>([]);
  const [state, setState] = useState<State>("loading");
  const [sync, setSync] = useState<SyncState>("synced");
  const [checkingIn, setCheckingIn] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setState("no-telegram");
      return;
    }
    setState("loading");
    const activeId = getActiveWorkspaceId();
    try {
      const [listRes, currRes] = await Promise.all([
        fetch("/api/workspaces/list", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ initData })
        }),
        fetch("/api/workspaces/current", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            initData,
            ...(activeId ? { workspaceId: activeId } : {})
          })
        })
      ]);
      if (!currRes.ok) throw new Error(await currRes.text());
      const { workspace } = (await currRes.json()) as {
        workspace: Workspace | null;
      };
      if (listRes.ok) {
        const { workspaces } = (await listRes.json()) as {
          workspaces: Membership[];
        };
        setMemberships(workspaces);
      }
      setWs(workspace);
      if (workspace) setActiveWorkspaceId(workspace.id);
      setState(workspace ? "idle" : "no-workspace");

      // Owners and organizers see the invite codes on their Home.
      if (workspace && (workspace.role === "owner" || workspace.role === "organizer")) {
        const cRes = await postJson("/api/workspaces/codes", { initData });
        if (cRes.ok) {
          const { codes: c } = (await cRes.json()) as { codes: InviteCode[] };
          setCodes(c);
        }
      } else {
        setCodes([]);
      }
    } catch {
      setState("error");
    }
  }, []);

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied((c) => (c === code ? null : c)), 1500);
    } catch {}
  }

  useEffect(() => {
    readyTelegram();
    wireOnlineDrain();
    void load();
  }, [load]);

  function pickWorkspace(id: string) {
    setActiveWorkspaceId(id);
    void load();
  }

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

          {codes.length > 0 && (ws.role === "owner" || ws.role === "organizer") && (
            <Card>
              <p className="text-xs uppercase tracking-wider text-obsidian/50">
                {t("home.inviteCodes")}
              </p>
              <p className="mt-1 text-sm text-obsidian/70">
                {t("home.inviteHint")}
              </p>
              <ul className="mt-3 flex flex-col gap-2">
                {codes.map((c) => (
                  <li
                    key={c.role}
                    className="flex items-center justify-between gap-3 rounded-card border border-stone bg-ivory px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-obsidian/60">
                        {t(`manage.roles.${c.role}`)}
                      </p>
                      <p className="font-mono text-base tracking-widest text-forest">
                        {c.code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyCode(c.code)}
                      className="tap rounded-pill border border-forest px-3 py-1 text-xs text-forest"
                    >
                      {copied === c.code ? t("common.copied") : t("common.copy")}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {memberships.length > 1 && (
            <Card>
              <p className="text-xs uppercase tracking-wider text-obsidian/50">
                {t("home.yourGroups")}
              </p>
              <ul className="mt-2 flex flex-col gap-2">
                {memberships.map((m) => {
                  const active = m.id === ws.id;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => !active && pickWorkspace(m.id)}
                        disabled={active}
                        className={`tap w-full rounded-card border px-4 py-3 text-left ${
                          active
                            ? "border-forest bg-forest/5"
                            : "border-stone bg-ivory hover:bg-stone/30"
                        }`}
                      >
                        <p className="text-sm font-medium text-forest">
                          {m.name}
                        </p>
                        <p className="mt-0.5 text-xs text-obsidian/60">
                          {m.role}
                          <span className="mx-2 text-obsidian/30">·</span>
                          <span className="font-mono">{m.join_code}</span>
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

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
