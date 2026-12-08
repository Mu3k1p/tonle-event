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
  lead_user_id: string | null;
  crew_notes: string | null;
  capacity: number | null;
  photo_url: string | null;
  contact_phone: string | null;
  activities: string | null;
  resources: string | null;
  checked_in: boolean;
};

type Role = "owner" | "organizer" | "stop_lead" | "crew" | "attendee" | "sponsor";

type Member = {
  user_id: string | null;
  name: string;
  role: string;
};

type Draft = {
  id: string | null;
  name: string;
  description: string;
  address: string;
  startsAt: string;
  endsAt: string;
  leadUserId: string;
  crewNotes: string;
  capacity: string;
  photoUrl: string;
  contactPhone: string;
  activities: string;
  resources: string;
};

const EMPTY_DRAFT: Draft = {
  id: null,
  name: "",
  description: "",
  address: "",
  startsAt: "",
  endsAt: "",
  leadUserId: "",
  crewNotes: "",
  capacity: "",
  photoUrl: "",
  contactPhone: "",
  activities: "",
  resources: ""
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
  const [members, setMembers] = useState<Member[]>([]);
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

  async function openDraft(next: Draft) {
    setDraft(next);
    if (members.length === 0 && canManage) {
      const initData = getTelegramInitData();
      if (!initData) return;
      const res = await postJson("/api/members/list", { initData });
      if (res.ok) {
        const { members: m } = (await res.json()) as { members: Member[] };
        setMembers(m);
      }
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setError(null);
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const capacityNum = draft.capacity.trim() === "" ? null : Number(draft.capacity);
    if (capacityNum !== null && !Number.isFinite(capacityNum)) {
      setWorking(false);
      setError(t("schedule.addFailed"));
      return;
    }
    // Update sends null to clear a cleared field; create omits empty.
    const isUpdate = Boolean(draft.id);
    const str = (v: string) => (v.trim() === "" ? (isUpdate ? null : undefined) : v.trim());
    const body: Record<string, unknown> = {
      initData,
      name: draft.name,
      description: str(draft.description),
      address: str(draft.address),
      startsAt: toIso(draft.startsAt) ?? (isUpdate ? null : undefined),
      endsAt: toIso(draft.endsAt) ?? (isUpdate ? null : undefined),
      leadUserId: draft.leadUserId === "" ? (isUpdate ? null : undefined) : draft.leadUserId,
      crewNotes: str(draft.crewNotes),
      capacity: capacityNum,
      photoUrl: str(draft.photoUrl),
      contactPhone: str(draft.contactPhone),
      activities: str(draft.activities),
      resources: str(draft.resources)
    };
    const res = isUpdate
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

  const leadName = (leadUserId: string | null) => {
    if (!leadUserId) return null;
    const m = members.find((mm) => mm.user_id === leadUserId);
    return m?.name ?? null;
  };

  return (
    <Shell title={t("schedule.title")} sync="synced">
      {stops.length === 0 && !draft && (
        <Card>
          <p className="text-sm text-obsidian">
            {canManage ? t("schedule.emptyOrganizer") : t("schedule.empty")}
          </p>
          {canManage && (
            <div className="mt-3">
              <Button onClick={() => openDraft(EMPTY_DRAFT)}>
                {t("schedule.addStop")}
              </Button>
            </div>
          )}
        </Card>
      )}

      {stops.map((stop) => {
        const isCurrent = stop.id === currentStopId;
        const lead = leadName(stop.lead_user_id);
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
                {stop.photo_url && (
                  <img
                    src={stop.photo_url}
                    alt=""
                    className="mt-2 h-32 w-full rounded-card object-cover"
                    loading="lazy"
                  />
                )}
                <dl className="mt-2 grid grid-cols-1 gap-1 text-xs text-obsidian/70 sm:grid-cols-2">
                  {lead && (
                    <div>
                      <dt className="inline text-obsidian/50">{t("schedule.lead")}: </dt>
                      <dd className="inline">{lead}</dd>
                    </div>
                  )}
                  {stop.capacity !== null && (
                    <div>
                      <dt className="inline text-obsidian/50">
                        {t("schedule.capacity")}:{" "}
                      </dt>
                      <dd className="inline">{stop.capacity}</dd>
                    </div>
                  )}
                  {stop.contact_phone && (
                    <div>
                      <dt className="inline text-obsidian/50">
                        {t("schedule.contactPhone")}:{" "}
                      </dt>
                      <dd className="inline">
                        <a href={`tel:${stop.contact_phone}`} className="underline">
                          {stop.contact_phone}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
                {stop.activities && (
                  <div className="mt-2">
                    <p className="text-xs uppercase tracking-wider text-obsidian/50">
                      {t("schedule.activities")}
                    </p>
                    <p className="whitespace-pre-line text-sm text-obsidian">
                      {stop.activities}
                    </p>
                  </div>
                )}
                {stop.resources && (
                  <div className="mt-2">
                    <p className="text-xs uppercase tracking-wider text-obsidian/50">
                      {t("schedule.resources")}
                    </p>
                    <p className="whitespace-pre-line text-sm text-obsidian">
                      {stop.resources}
                    </p>
                  </div>
                )}
                {canManage && stop.crew_notes && (
                  <div className="mt-2 rounded-card bg-bronze/10 p-2">
                    <p className="text-xs uppercase tracking-wider text-bronze">
                      {t("schedule.crewNotes")}
                    </p>
                    <p className="whitespace-pre-line text-sm text-obsidian">
                      {stop.crew_notes}
                    </p>
                  </div>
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
                    openDraft({
                      id: stop.id,
                      name: stop.name,
                      description: stop.description ?? "",
                      address: stop.address ?? "",
                      startsAt: toLocalInput(stop.starts_at),
                      endsAt: toLocalInput(stop.ends_at),
                      leadUserId: stop.lead_user_id ?? "",
                      crewNotes: stop.crew_notes ?? "",
                      capacity: stop.capacity !== null ? String(stop.capacity) : "",
                      photoUrl: stop.photo_url ?? "",
                      contactPhone: stop.contact_phone ?? "",
                      activities: stop.activities ?? "",
                      resources: stop.resources ?? ""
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
          <Button onClick={() => openDraft(EMPTY_DRAFT)}>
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
            <label className="text-sm text-obsidian">
              {t("schedule.lead")}
              <select
                value={draft.leadUserId}
                onChange={(e) =>
                  setDraft({ ...draft, leadUserId: e.target.value })
                }
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
              >
                <option value="">{t("schedule.noLead")}</option>
                {members
                  .filter((m) => m.user_id)
                  .map((m) => (
                    <option key={m.user_id ?? ""} value={m.user_id ?? ""}>
                      {m.name} ({m.role})
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex-1 text-sm text-obsidian">
                {t("schedule.capacity")}
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={draft.capacity}
                  onChange={(e) =>
                    setDraft({ ...draft, capacity: e.target.value })
                  }
                  className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
                />
              </label>
              <label className="flex-1 text-sm text-obsidian">
                {t("schedule.contactPhone")}
                <input
                  type="tel"
                  value={draft.contactPhone}
                  onChange={(e) =>
                    setDraft({ ...draft, contactPhone: e.target.value })
                  }
                  maxLength={40}
                  className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
                />
              </label>
            </div>
            <label className="text-sm text-obsidian">
              {t("schedule.photoUrl")}
              <input
                type="url"
                value={draft.photoUrl}
                onChange={(e) => setDraft({ ...draft, photoUrl: e.target.value })}
                maxLength={500}
                placeholder="https://"
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
              />
            </label>
            <label className="text-sm text-obsidian">
              {t("schedule.activities")}
              <textarea
                value={draft.activities}
                onChange={(e) =>
                  setDraft({ ...draft, activities: e.target.value })
                }
                maxLength={2000}
                rows={3}
                placeholder={t("schedule.activitiesHint")}
                className="mt-1 w-full rounded-card border border-stone bg-ivory px-3 py-2"
              />
            </label>
            <label className="text-sm text-obsidian">
              {t("schedule.resources")}
              <textarea
                value={draft.resources}
                onChange={(e) =>
                  setDraft({ ...draft, resources: e.target.value })
                }
                maxLength={2000}
                rows={3}
                placeholder={t("schedule.resourcesHint")}
                className="mt-1 w-full rounded-card border border-stone bg-ivory px-3 py-2"
              />
            </label>
            <label className="text-sm text-obsidian">
              {t("schedule.crewNotes")}
              <textarea
                value={draft.crewNotes}
                onChange={(e) =>
                  setDraft({ ...draft, crewNotes: e.target.value })
                }
                maxLength={1000}
                rows={3}
                placeholder={t("schedule.crewNotesHint")}
                className="mt-1 w-full rounded-card border border-stone bg-ivory px-3 py-2"
              />
            </label>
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
