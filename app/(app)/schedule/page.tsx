"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData } from "@/lib/telegram/client";
import { getActiveWorkspaceId } from "@/lib/workspaces/active";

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

export default function SchedulePage() {
  const { t } = useI18n();
  const [stops, setStops] = useState<Stop[]>([]);
  const [currentStopId, setCurrentStopId] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    const body = JSON.stringify({
      initData,
      workspaceId: getActiveWorkspaceId() ?? undefined
    });
    const [stopsRes, meRes] = await Promise.all([
      fetch("/api/stops/list", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body
      }),
      fetch("/api/me", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body
      })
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

  async function addStop(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const res = await fetch("/api/stops/create", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        initData,
        name,
        description: description || undefined
      })
    });
    setWorking(false);
    if (!res.ok) {
      setError(t("schedule.addFailed"));
      return;
    }
    setName("");
    setDescription("");
    setAdding(false);
    void load();
  }

  async function setCurrent(stopId: string | null) {
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await fetch("/api/stops/set-current", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData, stopId })
    });
    if (res.ok) void load();
  }

  return (
    <Shell title={t("schedule.title")} sync="synced">
      {stops.length === 0 && !adding && (
        <Card>
          <p className="text-sm text-obsidian">
            {canManage ? t("schedule.emptyOrganizer") : t("schedule.empty")}
          </p>
          {canManage && (
            <div className="mt-3">
              <Button onClick={() => setAdding(true)}>{t("schedule.addStop")}</Button>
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
              </div>
              {stop.checked_in && (
                <span className="rounded-pill bg-forest/15 px-2 py-1 text-xs text-forest">
                  {t("schedule.checkedIn")}
                </span>
              )}
            </div>
            {canManage && !isCurrent && (
              <div className="mt-3">
                <Button onClick={() => setCurrent(stop.id)}>
                  {t("schedule.makeCurrent")}
                </Button>
              </div>
            )}
          </Card>
        );
      })}

      {canManage && stops.length > 0 && !adding && (
        <Card>
          <Button onClick={() => setAdding(true)}>{t("schedule.addStop")}</Button>
        </Card>
      )}

      {adding && (
        <Card>
          <form onSubmit={addStop} className="flex flex-col gap-3">
            <label className="text-sm text-obsidian">
              {t("schedule.stopName")}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                required
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
              />
            </label>
            <label className="text-sm text-obsidian">
              {t("schedule.stopDescription")}
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
                rows={3}
                className="mt-1 w-full rounded-card border border-stone bg-ivory px-3 py-2"
              />
            </label>
            {error && (
              <p className="text-sm text-bronze" role="alert">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="submit" disabled={working || !name.trim()}>
                {working ? t("schedule.saving") : t("common.save")}
              </Button>
              <Button type="button" onClick={() => setAdding(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </Shell>
  );
}
