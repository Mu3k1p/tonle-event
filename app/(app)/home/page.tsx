"use client";

import { useEffect, useState } from "react";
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
import type { SyncState } from "@/components/SyncChip";
import { postJson } from "@/lib/api/client";
import { useVisibleInterval } from "@/lib/hooks/useInterval";
import { useDelayedFlag } from "@/lib/hooks/useDelayedFlag";
import { useWorkspace } from "@/lib/workspaces/provider";

type InviteCode = { role: string; code: string };

const POLL_MS = 30_000;

export default function HomePage() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const { loading, workspace: ws, memberships, refresh, switchTo } = useWorkspace();
  const [codes, setCodes] = useState<InviteCode[]>([]);
  const [sync, setSync] = useState<SyncState>("synced");
  const [checkingIn, setCheckingIn] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [rotateTarget, setRotateTarget] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const showSkeleton = useDelayedFlag(loading);

  useEffect(() => {
    readyTelegram();
    wireOnlineDrain();
  }, []);

  // Warm the routes a given role is likely to tap next.
  useEffect(() => {
    if (!ws) return;
    const routes = ["/schedule", "/feedback", "/booths"];
    if (ws.role === "stop_lead" || ws.role === "crew") routes.push("/roster");
    if (ws.role === "organizer" || ws.role === "owner") {
      routes.push("/roster", "/manage", "/broadcast", "/raffle");
    }
    if (ws.role === "owner") routes.push("/manage-sponsors");
    if (ws.role === "sponsor") routes.push("/sponsor");
    for (const r of routes) router.prefetch(r);
  }, [ws?.id, ws?.role, router]);

  // Pull invite codes when the workspace or role changes.
  useEffect(() => {
    if (!ws || (ws.role !== "owner" && ws.role !== "organizer")) {
      setCodes([]);
      return;
    }
    const initData = getTelegramInitData();
    if (!initData) return;
    let cancelled = false;
    (async () => {
      const res = await postJson("/api/workspaces/codes", { initData });
      if (!cancelled && res.ok) {
        const { codes: c } = (await res.json()) as { codes: InviteCode[] };
        setCodes(c);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ws?.id, ws?.role]);

  // Keep current_stop + announcements fresh while the tab is open.
  useVisibleInterval(() => void refresh({ quiet: true }), POLL_MS);

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setTimeout(() => setCopied((c) => (c === code ? null : c)), 1500);
    } catch {}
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
      await refresh({ quiet: true });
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

  if (loading && showSkeleton) {
    return (
      <Shell title={t("home.title")} sync={sync}>
        <SkeletonCard />
        <SkeletonCard />
      </Shell>
    );
  }

  if (!loading && !ws) {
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

          {ws.public_slug && (ws.role === "owner" || ws.role === "organizer") && (
            <Card>
              <p className="text-xs uppercase tracking-wider text-obsidian/50">
                {t("home.sharePublic")}
              </p>
              <p className="mt-1 text-sm text-obsidian/70">
                {t("home.sharePublicHint")}
              </p>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-card border border-stone bg-ivory px-3 py-2">
                <code className="truncate text-xs text-forest">
                  {`/e/${ws.public_slug}`}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/e/${ws.public_slug}`;
                    navigator.clipboard?.writeText(url).then(
                      () => toast.show("success", t("common.copied")),
                      () => toast.show("danger", t("common.tryAgain"))
                    );
                  }}
                  className="tap rounded-pill border border-forest px-3 py-1 text-xs text-forest active:scale-95"
                >
                  {t("common.copy")}
                </button>
              </div>
            </Card>
          )}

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
                        className="tap rounded-pill border border-forest px-3 py-1 text-xs text-forest transition-transform active:scale-95"
                      >
                        {copied === c.code ? t("common.copied") : t("common.copy")}
                      </button>
                      {ws.role === "owner" && (
                        <button
                          type="button"
                          onClick={() => setRotateTarget(c.role)}
                          className="tap rounded-pill border border-bronze px-3 py-1 text-xs text-bronze transition-transform active:scale-95"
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
                        onClick={() => !active && switchTo(m.id)}
                        disabled={active}
                        className={`tap w-full rounded-card border px-4 py-3 text-left transition-transform active:scale-[0.98] ${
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
                    {ws.role === "owner" && (
                      <Button onClick={() => router.push("/manage-sponsors")}>
                        {t("sponsor.manageTitle")}
                      </Button>
                    )}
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
