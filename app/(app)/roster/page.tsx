"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import {
  Badge,
  EmptyState,
  Input,
  SkeletonCard,
  useToast
} from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Entry = {
  check_in_id: string;
  checked_in_at: string;
  user: { id: string; name: string; username: string | null } | null;
};

type Member = {
  user_id: string;
  name: string;
  username: string | null;
  checked_in: boolean;
};

export default function RosterPage() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [stopName, setStopName] = useState<string | null>(null);
  const [currentStopId, setCurrentStopId] = useState<string | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "empty" | "forbidden">(
    "loading"
  );
  const [q, setQ] = useState("");
  const [checkingIn, setCheckingIn] = useState<string | null>(null);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    const [rosterRes, memsRes] = await Promise.all([
      postJson("/api/stops/roster", { initData }),
      postJson("/api/members/for-checkin", { initData })
    ]);
    if (rosterRes.status === 403) {
      setState("forbidden");
      return;
    }
    if (rosterRes.ok) {
      const { stop, checked_in } = (await rosterRes.json()) as {
        stop: { name: string } | null;
        checked_in: Entry[];
      };
      setStopName(stop?.name ?? null);
      setEntries(checked_in);
      setState(checked_in.length === 0 ? "empty" : "idle");
    } else {
      setState("empty");
    }
    if (memsRes.ok) {
      const { members: m, current_stop_id } = (await memsRes.json()) as {
        members: Member[];
        current_stop_id: string | null;
      };
      setMembers(m);
      setCurrentStopId(current_stop_id);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const notYet = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return members
      .filter((m) => !m.checked_in)
      .filter((m) => {
        if (!needle) return true;
        return (
          m.name.toLowerCase().includes(needle) ||
          (m.username && m.username.toLowerCase().includes(needle))
        );
      })
      .slice(0, 20);
  }, [members, q]);

  async function checkInOther(userId: string, name: string) {
    const initData = getTelegramInitData();
    if (!initData || !currentStopId) return;
    setCheckingIn(userId);
    const res = await postJson("/api/check-ins/create", {
      initData,
      targetUserId: userId,
      stopId: currentStopId
    });
    setCheckingIn(null);
    if (res.ok) {
      toast.show("success", t("roster.checkedInName", { name }));
      void load();
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  if (state === "loading") {
    return (
      <Shell title={t("roster.title")} sync="synced">
        <SkeletonCard />
        <SkeletonCard />
      </Shell>
    );
  }

  return (
    <Shell title={t("roster.title")} sync="synced">
      {state === "forbidden" && <EmptyState title={t("roster.forbidden")} />}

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
              className="tap text-sm text-forest underline"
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
        <EmptyState title={t("roster.empty")} body={t("roster.emptyBody")} />
      )}

      {entries.length > 0 && (
        <Card>
          <p className="mb-2 text-xs uppercase tracking-wider text-obsidian/50">
            {t("roster.present")}
          </p>
          <ul className="flex flex-col gap-2">
            {entries.map((e) => (
              <li
                key={e.check_in_id}
                className="flex items-center justify-between gap-2 rounded-card border border-stone bg-ivory px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-obsidian">
                    {e.user?.name ?? t("roster.unknown")}
                  </p>
                  {e.user?.username && (
                    <p className="truncate text-xs text-obsidian/60">
                      @{e.user.username}
                    </p>
                  )}
                </div>
                <Badge tone="success">{t("schedule.checkedIn")}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {state !== "forbidden" && currentStopId && (
        <Card>
          <p className="text-xs uppercase tracking-wider text-obsidian/50">
            {t("roster.checkInSomeone")}
          </p>
          <p className="mt-1 text-sm text-obsidian/70">
            {t("roster.checkInSomeoneHint")}
          </p>
          <div className="mt-3">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("roster.searchPlaceholder")}
              maxLength={80}
            />
          </div>
          {notYet.length === 0 ? (
            <p className="mt-3 text-sm text-obsidian/60">
              {q.trim()
                ? t("roster.searchNoResults")
                : t("roster.allCheckedIn")}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {notYet.map((m) => (
                <li
                  key={m.user_id}
                  className="flex items-center justify-between gap-2 rounded-card border border-stone bg-ivory px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-obsidian">
                      {m.name}
                    </p>
                    {m.username && (
                      <p className="truncate text-xs text-obsidian/60">
                        @{m.username}
                      </p>
                    )}
                  </div>
                  <Button
                    onClick={() => void checkInOther(m.user_id, m.name)}
                    disabled={checkingIn === m.user_id}
                  >
                    {checkingIn === m.user_id
                      ? t("home.checkingIn")
                      : t("home.checkInCta")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>
    </Shell>
  );
}
