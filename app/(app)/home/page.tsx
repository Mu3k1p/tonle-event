"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import {
  Badge,
  ConfirmSheet,
  EmptyState,
  SkeletonCard,
  useToast
} from "@/components/ui";
import { getTelegramInitData, readyTelegram } from "@/lib/telegram/client";
import { enqueue, wireOnlineDrain } from "@/lib/offline/queue";
import type { Workspace } from "@/lib/workspaces/client";
import type { SyncState } from "@/components/SyncChip";
import {
  getActiveWorkspaceId,
  setActiveWorkspaceId
} from "@/lib/workspaces/active";
import { postJson } from "@/lib/api/client";
import { useVisibleInterval } from "@/lib/hooks/useInterval";

type State = "idle" | "loading" | "no-telegram" | "no-workspace" | "error";

type Membership = {
  id: string;
  name: string;
  kind: string;
  join_code: string;
  role: string;
};

type InviteCode = { role: string; code: string };

const POLL_MS = 30_000;

export default function HomePage() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [codes, setCodes] = useState<InviteCode[]>([]);
  const [state, setState] = useState<State>("loading");
  const [sync, setSync] = useState<SyncState>("synced");
  const [checkingIn, setCheckingIn] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [rotateTarget, setRotateTarget] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);

  const load = useCallback(async (quiet = false) => {
    const initData = getTelegramInitData();
    if (!initData) {
      setState("no-telegram");
      return;
    }
    if (!quiet) setState("loading");
    const activeId = getActiveWorkspaceId();
    try {
      const [listRes, currRes] = await Promise.all([
        postJson("/api/workspaces/list", { initData }),
        postJson("/api/workspaces/current", {
          initData,
          ...(activeId ? { workspaceId: activeId } : {})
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
      if (!quiet) setState("error");
    }
  }, []);

  // Light background refresh for the "now" stop and new announcements.
  useVisibleInterval(() => void load(true), POLL_MS);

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
      toast.show("success", t("home.checkedInToast"));
      await load(true);
    } else if (!result.response) {
      setSync("saved");
      toast.show("info", t("home.savedOffline"));
    } else {
      setSync("synced");
      toast.show("danger", t("common.tryAgain"));
    }
  }

  async function rotate(role: string) {
    const initData = getTelegramInitData();
    if (!initData) return;
    setRotating(true);
    const res = await postJson("/api/workspaces/rotate-code", { initData, role });
    setRotating(false);
    setRotateTarget(null);
    if (res.ok) {
      const { code } = (await res.json()) as { code: string };
      setCodes((prev) =>
        prev.map((c) => (c.role === role ? { ...c, code } : c))
      );
      toast.show("success", t("home.codeRotated"));
    } else if (res.status === 403) {
      toast.show("danger", t("home.onlyOwnerRotate"));
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  if (state === "loading") {
    return (
      <Shell title={t("home.title")} sync={sync}>
        <SkeletonCard />
        <SkeletonCard />
      </Shell>
    );
  }

  if (state === "no-workspace") {
    return (
      <Shell title={t("home.title")} sync={sync}>
        <EmptyState
          title={t("home.noWorkspaceTitle")}
          body={t("home.emptyHint")}
          action={
            <div className="flex gap-2">
              <Button onClick={() => router.push("/entry/join")}>
                {t("entry.joinGroup")}
              </Button>
              <Button variant="secondary" onClick={() => router.push("/entry/create")}>
                {t("entry.createGroup")}
              </Button>
            </div>
          }
        />
      </Shell>
    );
  }

  return (
    <Shell title={ws?.name ?? t("home.title")} sync={sync}>
      {state === "no-telegram" && (
        <EmptyState title={t("home.noTelegram")} />
      )}

      {state === "error" && (
        <EmptyState
          title={t("home.sessionError")}
          action={<Button onClick={() => void load()}>{t("common.retry")}</Button>}
        />
      )}

      {ws && (
        <>
          <Card>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm text-obsidian/70">{t("home.greeting")}</p>
                <h2 className="mt-1 text-xl font-semibold text-forest">
                  {ws.name}
                </h2>
                <p className="mt-1 text-sm text-obsidian/70">
                  {t("home.memberCount", { count: ws.member_count })}
                </p>
              </div>
              <Badge tone="forest">{t(`manage.roles.${ws.role}`)}</Badge>
            </div>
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
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyCode(c.code)}
                        className="tap rounded-pill border border-forest px-3 py-1 text-xs text-forest"
                      >
                        {copied === c.code ? t("common.copied") : t("common.copy")}
                      </button>
                      {ws.role === "owner" && (
                        <button
                          type="button"
                          onClick={() => setRotateTarget(c.role)}
                          className="tap rounded-pill border border-bronze px-3 py-1 text-xs text-bronze"
                        >
                          {t("home.rotate")}
                        </button>
                      )}
                    </div>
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
                        <p className="mt-0.5 flex items-center gap-2 text-xs text-obsidian/60">
                          <Badge tone="neutral">{t(`manage.roles.${m.role}`)}</Badge>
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
            <Card className="border-forest/30 bg-forest/5 shadow-e2">
              <p className="text-xs uppercase tracking-wider text-forest">
                {t("home.announcement")}
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-obsidian">
                {ws.latest_announcement.body}
              </p>
            </Card>
          )}

          <Card>
            {ws.current_stop ? (
              <>
                <div className="flex items-center gap-2">
                  <p className="text-xs uppercase tracking-wider text-obsidian/50">
                    {t("home.currentStop")}
                  </p>
                  <Badge tone="forest">{t("schedule.now")}</Badge>
                </div>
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

      <ConfirmSheet
        open={rotateTarget !== null}
        title={t("home.rotateConfirmTitle")}
        body={t("home.rotateConfirmBody")}
        confirmLabel={t("home.rotate")}
        cancelLabel={t("common.cancel")}
        busy={rotating}
        onConfirm={() => rotateTarget && void rotate(rotateTarget)}
        onCancel={() => setRotateTarget(null)}
      />
    </Shell>
  );
}
