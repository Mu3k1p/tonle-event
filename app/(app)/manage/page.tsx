"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData } from "@/lib/telegram/client";

type Role =
  | "owner"
  | "organizer"
  | "stop_lead"
  | "crew"
  | "attendee"
  | "sponsor";
type Status = "active" | "pending" | "revoked";

type Member = {
  membership_id: string;
  role: Role;
  status: Status;
  joined_at: string;
  user_id: string | null;
  name: string;
  username: string | null;
  is_me: boolean;
};

type Stop = { id: string; name: string; lead_user_id: string | null };

const ROLES: Role[] = [
  "attendee",
  "crew",
  "stop_lead",
  "sponsor",
  "organizer",
  "owner"
];

export default function ManagePage() {
  const { t } = useI18n();
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [stops, setStops] = useState<Stop[]>([]);
  const [state, setState] = useState<"loading" | "idle" | "forbidden">("loading");
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setState("forbidden");
      return;
    }
    const res = await fetch("/api/members/list", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData })
    });
    if (res.status === 403) {
      setState("forbidden");
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as { members: Member[]; stops: Stop[] };
    setMembers(data.members);
    setStops(data.stops);
    setState("idle");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(
    m: Member,
    body: Partial<{ role: Role; status: Status; stopId: string | null }>
  ) {
    const initData = getTelegramInitData();
    if (!initData) return;
    setSavingId(m.membership_id);
    await fetch("/api/members/update", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        initData,
        membershipId: m.membership_id,
        ...body
      })
    });
    setSavingId(null);
    void load();
  }

  if (state === "forbidden") {
    return (
      <Shell title={t("manage.title")} sync="synced">
        <Card>
          <p className="text-sm text-obsidian">{t("manage.forbidden")}</p>
        </Card>
      </Shell>
    );
  }

  const stopsById = new Map(stops.map((s) => [s.id, s]));
  const currentLeadStopId = (userId: string | null) =>
    userId ? stops.find((s) => s.lead_user_id === userId)?.id ?? "" : "";

  return (
    <Shell title={t("manage.title")} sync="synced">
      <Card>
        <p className="text-xs uppercase tracking-wider text-obsidian/50">
          {t("manage.subtitle")}
        </p>
        <p className="mt-1 text-sm text-obsidian">
          {t("manage.count", { count: members.length })}
        </p>
      </Card>
      {members.map((m) => {
        const leadFor = currentLeadStopId(m.user_id);
        return (
          <Card key={m.membership_id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-obsidian">
                  {m.name}
                  {m.is_me && (
                    <span className="ml-2 rounded-pill bg-forest/10 px-2 py-0.5 text-xs text-forest">
                      {t("manage.you")}
                    </span>
                  )}
                </p>
                {m.username && (
                  <p className="text-xs text-obsidian/60">@{m.username}</p>
                )}
                {m.status !== "active" && (
                  <p className="mt-1 text-xs text-bronze">
                    {t(`manage.status.${m.status}`)}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              <label className="text-xs text-obsidian/70">
                {t("manage.role")}
                <select
                  value={m.role}
                  disabled={m.is_me || savingId === m.membership_id}
                  onChange={(e) => patch(m, { role: e.target.value as Role })}
                  className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3 text-sm"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`manage.roles.${r}`)}
                    </option>
                  ))}
                </select>
              </label>

              {m.role === "stop_lead" && stops.length > 0 && (
                <label className="text-xs text-obsidian/70">
                  {t("manage.assignStop")}
                  <select
                    value={leadFor}
                    disabled={savingId === m.membership_id}
                    onChange={(e) =>
                      patch(m, { stopId: e.target.value || null })
                    }
                    className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3 text-sm"
                  >
                    <option value="">{t("manage.noStop")}</option>
                    {stops.map((s) => (
                      <option
                        key={s.id}
                        value={s.id}
                        disabled={
                          !!s.lead_user_id &&
                          s.lead_user_id !== m.user_id &&
                          s.id !== leadFor
                        }
                      >
                        {s.name}
                        {s.lead_user_id && s.lead_user_id !== m.user_id
                          ? " · " + t("manage.taken")
                          : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {!m.is_me && m.status === "active" && (
                <button
                  type="button"
                  onClick={() => patch(m, { status: "revoked" })}
                  disabled={savingId === m.membership_id}
                  className="tap self-start text-sm text-bronze underline"
                >
                  {t("manage.revoke")}
                </button>
              )}
              {!m.is_me && m.status === "revoked" && (
                <button
                  type="button"
                  onClick={() => patch(m, { status: "active" })}
                  disabled={savingId === m.membership_id}
                  className="tap self-start text-sm text-forest underline"
                >
                  {t("manage.restore")}
                </button>
              )}
            </div>
          </Card>
        );
      })}

      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>
    </Shell>
  );
}
