"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Stop = {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  starts_at: string | null;
  ends_at: string | null;
  order_index: number;
  checked_in: boolean;
};

type Role = "owner" | "organizer" | "stop_lead" | "crew" | "attendee" | "sponsor";

type Draft = {
  id: string | null;
  name: string;
  description: string;
  address: string;
  startsAt: string;
  endsAt: string;
};

const EMPTY_DRAFT: Draft = {
  id: null,
  name: "",
  description: "",
  address: "",
  startsAt: "",
  endsAt: ""
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIso(local: string): string | null {
  if (!local) return null;
  const d = new Date(local);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

export default function SchedulePage() {
  const { t } = useI18n();
  const [stops, setStops] = useState<Stop[]>([]);
  const [currentStopId, setCurrentStopId] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    const [stopsRes, meRes] = await Promise.all([
      postJson("/api/stops/list", { initData }),
      postJson("/api/me", { initData })
    ]);
    if (stopsRes.ok) {
      const { stops: s, current_stop_id } = (await stopsRes.json()) as {
        stops: Stop[];
        current_stop_id: string | null;
      };
      setStops(s);
      setCurrentStopId(current_stop_id);
    }
    if (meRes.ok) {
      const { workspace } = await meRes.json();
      setRole(workspace?.role ?? null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const canManage = role === "owner" || role === "organizer";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const body: Record<string, unknown> = {
      initData,
      name: draft.name,
      description: draft.description || undefined,
      address: draft.address || undefined,
      startsAt: toIso(draft.startsAt) ?? undefined,
      endsAt: toIso(draft.endsAt) ?? undefined
    };
    const res = draft.id
      ? await postJson("/api/stops/update", { ...body, stopId: draft.id })
      : await postJson("/api/stops/create", body);
    setWorking(false);
    if (!res.ok) {
      setError(t("schedule.addFailed"));
      return;
    }
    setDraft(null);
    void load();
  }

  async function remove(stopId: string) {
    if (!confirm(t("schedule.confirmDelete"))) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await postJson("/api/stops/delete", { initData, stopId });
    if (res.ok) void load();
  }

  async function setCurrent(stopId: string | null) {
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await postJson("/api/stops/set-current", { initData, stopId });
    if (res.ok) void load();
  }

  return (
    <Shell title={t("schedule.title")} sync="synced">
      {stops.length === 0 && !draft && (
        <Card>
          <p className="text-sm text-obsidian">
            {canManage ? t("schedule.emptyOrganizer") : t("schedule.empty")}
          </p>
          {canManage && (
            <div className="mt-3">
              <Button onClick={() => setDraft(EMPTY_DRAFT)}>
                {t("schedule.addStop")}
              </Button>
            </div>
          )}
        </Card>
      )}

      {stops.map((stop) => {
        const isCurrent = stop.id === currentStopId;
        return (
          <Card
            key={stop.id}
            className={isCurrent ? "border-forest bg-forest/5" : undefined}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs uppercase tracking-wider text-obsidian/50">
                  {isCurrent ? t("schedule.now") : t("schedule.stopLabel")}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-forest">
                  {stop.name}
                </h3>
                {stop.description && (
                  <p className="mt-1 text-sm text-obsidian">{stop.description}</p>
                )}
                {stop.address && (
                  <p className="mt-1 text-xs text-obsidian/60">{stop.address}</p>
                )}
                {(stop.starts_at || stop.ends_at) && (
                  <p className="mt-1 text-xs text-obsidian/60">
                    {stop.starts_at ? new Date(stop.starts_at).toLocaleString() : ""}
                    {stop.ends_at ? " – " + new Date(stop.ends_at).toLocaleString() : ""}
                  </p>
                )}
              </div>
              {stop.checked_in && (
                <span className="rounded-pill bg-forest/15 px-2 py-1 text-xs text-forest">
                  {t("schedule.checkedIn")}
                </span>
              )}
            </div>
            {canManage && (
              <div className="mt-3 flex flex-wrap gap-2">
                {!isCurrent && (
                  <Button onClick={() => setCurrent(stop.id)}>
                    {t("schedule.makeCurrent")}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() =>
                    setDraft({
                      id: stop.id,
                      name: stop.name,
                      description: stop.description ?? "",
                      address: stop.address ?? "",
                      startsAt: toLocalInput(stop.starts_at),
                      endsAt: toLocalInput(stop.ends_at)
                    })
                  }
                >
                  {t("common.edit")}
                </Button>
                <button
                  type="button"
                  onClick={() => remove(stop.id)}
                  className="tap text-sm text-bronze underline"
                >
                  {t("common.delete")}
                </button>
              </div>
            )}
          </Card>
        );
      })}

      {canManage && stops.length > 0 && !draft && (
        <Card>
          <Button onClick={() => setDraft(EMPTY_DRAFT)}>
            {t("schedule.addStop")}
          </Button>
        </Card>
      )}

      {draft && (
        <Card>
          <form onSubmit={save} className="flex flex-col gap-3">
            <label className="text-sm text-obsidian">
              {t("schedule.stopName")}
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                maxLength={80}
                required
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
              />
            </label>
            <label className="text-sm text-obsidian">
              {t("schedule.stopDescription")}
              <textarea
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
                maxLength={500}
                rows={3}
                className="mt-1 w-full rounded-card border border-stone bg-ivory px-3 py-2"
              />
            </label>
            <label className="text-sm text-obsidian">
              {t("schedule.stopAddress")}
              <input
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                maxLength={200}
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
              />
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex-1 text-sm text-obsidian">
                {t("schedule.startsAt")}
                <input
                  type="datetime-local"
                  value={draft.startsAt}
                  onChange={(e) =>
                    setDraft({ ...draft, startsAt: e.target.value })
                  }
                  className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
                />
              </label>
              <label className="flex-1 text-sm text-obsidian">
                {t("schedule.endsAt")}
                <input
                  type="datetime-local"
                  value={draft.endsAt}
                  onChange={(e) =>
                    setDraft({ ...draft, endsAt: e.target.value })
                  }
                  className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
                />
              </label>
            </div>
            {error && (
              <p className="text-sm text-bronze" role="alert">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="submit" disabled={working || !draft.name.trim()}>
                {working ? t("schedule.saving") : t("common.save")}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setDraft(null)}>
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </Shell>
  );
}
