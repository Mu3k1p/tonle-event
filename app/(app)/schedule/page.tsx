"use client";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import {
  Badge,
  ConfirmSheet,
  EmptyState,
  FormField,
  Input,
  Select,
  SkeletonCard,
  Textarea,
  useToast
} from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";
import { useDelayedFlag } from "@/lib/hooks/useDelayedFlag";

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
  map_url: string | null;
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
  mapUrl: string;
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
  resources: "",
  mapUrl: ""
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
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [stops, setStops] = useState<Stop[]>([]);
  const [currentStopId, setCurrentStopId] = useState<string | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [working, setWorking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Stop | null>(null);
  const [removing, setRemoving] = useState(false);
  const showSkeleton = useDelayedFlag(loading);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setLoading(false);
      return;
    }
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
    setLoading(false);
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
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const capacityNum = draft.capacity.trim() === "" ? null : Number(draft.capacity);
    if (capacityNum !== null && !Number.isFinite(capacityNum)) {
      setWorking(false);
      toast.show("danger", t("schedule.addFailed"));
      return;
    }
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
      resources: str(draft.resources),
      mapUrl: str(draft.mapUrl)
    };
    const res = isUpdate
      ? await postJson("/api/stops/update", { ...body, stopId: draft.id })
      : await postJson("/api/stops/create", body);
    setWorking(false);
    if (!res.ok) {
      toast.show("danger", t("schedule.addFailed"));
      return;
    }
    toast.show("success", isUpdate ? t("common.saved") : t("schedule.added"));
    setDraft(null);
    void load();
  }

  async function confirmRemove() {
    if (!deleteTarget) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setRemoving(true);
    const res = await postJson("/api/stops/delete", {
      initData,
      stopId: deleteTarget.id
    });
    setRemoving(false);
    if (res.ok) {
      toast.show("success", t("schedule.deleted"));
      setDeleteTarget(null);
      void load();
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  async function setCurrent(stopId: string | null) {
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await postJson("/api/stops/set-current", { initData, stopId });
    if (res.ok) {
      toast.show("success", t("schedule.nowSet"));
      void load();
    }
  }

  const leadName = (leadUserId: string | null) => {
    if (!leadUserId) return null;
    const m = members.find((mm) => mm.user_id === leadUserId);
    return m?.name ?? null;
  };

  return (
    <Shell title={t("schedule.title")} sync="synced">
      {loading && showSkeleton && (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      )}

      {!loading && stops.length === 0 && !draft && (
        <EmptyState
          title={canManage ? t("schedule.emptyOrganizer") : t("schedule.empty")}
          body={canManage ? t("schedule.emptyBody") : undefined}
          action={
            canManage ? (
              <Button onClick={() => openDraft(EMPTY_DRAFT)}>
                {t("schedule.addStop")}
              </Button>
            ) : null
          }
        />
      )}

      {stops.map((stop) => {
        const isCurrent = stop.id === currentStopId;
        const lead = leadName(stop.lead_user_id);
        return (
          <Card
            key={stop.id}
            className={isCurrent ? "border-forest bg-forest/5 shadow-e2" : "shadow-e1"}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-xs uppercase tracking-wider text-obsidian/50">
                    {isCurrent ? t("schedule.now") : t("schedule.stopLabel")}
                  </p>
                  {isCurrent && <Badge tone="forest">{t("schedule.now")}</Badge>}
                </div>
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
                {(stop.map_url || stop.contact_phone) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {stop.map_url && (
                      <a
                        href={stop.map_url}
                        target="_blank"
                        rel="noreferrer"
                        className="tap inline-flex items-center rounded-pill bg-forest/15 px-3 py-1 text-xs font-medium text-forest"
                      >
                        {t("schedule.openMap")}
                      </a>
                    )}
                    {stop.contact_phone && (
                      <a
                        href={`tel:${stop.contact_phone}`}
                        className="tap inline-flex items-center rounded-pill bg-british/10 px-3 py-1 text-xs font-medium text-british"
                      >
                        {t("schedule.callLead")}
                      </a>
                    )}
                  </div>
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
                <Badge tone="success">{t("schedule.checkedIn")}</Badge>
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
                      resources: stop.resources ?? "",
                      mapUrl: stop.map_url ?? ""
                    })
                  }
                >
                  {t("common.edit")}
                </Button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(stop)}
                  className="tap text-sm text-danger underline"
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
        <Card className="shadow-e2">
          <form onSubmit={save} className="flex flex-col gap-3">
            <FormField label={t("schedule.stopName")}>
              {({ id, invalid }) => (
                <Input
                  id={id}
                  invalid={invalid}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  maxLength={80}
                  required
                />
              )}
            </FormField>
            <FormField label={t("schedule.stopDescription")} optional>
              {({ id, invalid }) => (
                <Textarea
                  id={id}
                  invalid={invalid}
                  value={draft.description}
                  onChange={(e) =>
                    setDraft({ ...draft, description: e.target.value })
                  }
                  maxLength={500}
                />
              )}
            </FormField>
            <FormField label={t("schedule.stopAddress")} optional>
              {({ id, invalid }) => (
                <Input
                  id={id}
                  invalid={invalid}
                  value={draft.address}
                  onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                  maxLength={200}
                />
              )}
            </FormField>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex-1">
                <FormField label={t("schedule.startsAt")} optional>
                  {({ id }) => (
                    <Input
                      id={id}
                      type="datetime-local"
                      value={draft.startsAt}
                      onChange={(e) =>
                        setDraft({ ...draft, startsAt: e.target.value })
                      }
                    />
                  )}
                </FormField>
              </div>
              <div className="flex-1">
                <FormField label={t("schedule.endsAt")} optional>
                  {({ id }) => (
                    <Input
                      id={id}
                      type="datetime-local"
                      value={draft.endsAt}
                      onChange={(e) =>
                        setDraft({ ...draft, endsAt: e.target.value })
                      }
                    />
                  )}
                </FormField>
              </div>
            </div>
            <FormField label={t("schedule.lead")} optional>
              {({ id }) => (
                <Select
                  id={id}
                  value={draft.leadUserId}
                  onChange={(e) =>
                    setDraft({ ...draft, leadUserId: e.target.value })
                  }
                >
                  <option value="">{t("schedule.noLead")}</option>
                  {members
                    .filter((m) => m.user_id)
                    .map((m) => (
                      <option key={m.user_id ?? ""} value={m.user_id ?? ""}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                </Select>
              )}
            </FormField>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex-1">
                <FormField label={t("schedule.capacity")} optional>
                  {({ id }) => (
                    <Input
                      id={id}
                      type="number"
                      min={0}
                      max={100000}
                      value={draft.capacity}
                      onChange={(e) =>
                        setDraft({ ...draft, capacity: e.target.value })
                      }
                    />
                  )}
                </FormField>
              </div>
              <div className="flex-1">
                <FormField label={t("schedule.contactPhone")} optional>
                  {({ id }) => (
                    <Input
                      id={id}
                      type="tel"
                      value={draft.contactPhone}
                      onChange={(e) =>
                        setDraft({ ...draft, contactPhone: e.target.value })
                      }
                      maxLength={40}
                    />
                  )}
                </FormField>
              </div>
            </div>
            <FormField label={t("schedule.photoUrl")} optional>
              {({ id }) => (
                <Input
                  id={id}
                  type="url"
                  value={draft.photoUrl}
                  onChange={(e) => setDraft({ ...draft, photoUrl: e.target.value })}
                  maxLength={500}
                  placeholder="https://"
                />
              )}
            </FormField>
            <FormField
              label={t("schedule.mapUrl")}
              hint={t("schedule.mapUrlHint")}
              optional
            >
              {({ id }) => (
                <Input
                  id={id}
                  type="url"
                  value={draft.mapUrl}
                  onChange={(e) => setDraft({ ...draft, mapUrl: e.target.value })}
                  maxLength={500}
                  placeholder="https://maps.google.com/..."
                />
              )}
            </FormField>
            <FormField
              label={t("schedule.activities")}
              hint={t("schedule.activitiesHint")}
              optional
            >
              {({ id }) => (
                <Textarea
                  id={id}
                  value={draft.activities}
                  onChange={(e) =>
                    setDraft({ ...draft, activities: e.target.value })
                  }
                  maxLength={2000}
                />
              )}
            </FormField>
            <FormField
              label={t("schedule.resources")}
              hint={t("schedule.resourcesHint")}
              optional
            >
              {({ id }) => (
                <Textarea
                  id={id}
                  value={draft.resources}
                  onChange={(e) =>
                    setDraft({ ...draft, resources: e.target.value })
                  }
                  maxLength={2000}
                />
              )}
            </FormField>
            <FormField
              label={t("schedule.crewNotes")}
              hint={t("schedule.crewNotesHint")}
              optional
            >
              {({ id }) => (
                <Textarea
                  id={id}
                  value={draft.crewNotes}
                  onChange={(e) =>
                    setDraft({ ...draft, crewNotes: e.target.value })
                  }
                  maxLength={1000}
                />
              )}
            </FormField>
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

      <ConfirmSheet
        open={deleteTarget !== null}
        title={t("schedule.confirmDeleteTitle")}
        body={deleteTarget ? t("schedule.confirmDeleteBody", { name: deleteTarget.name }) : ""}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        danger
        busy={removing}
        onConfirm={confirmRemove}
        onCancel={() => setDeleteTarget(null)}
      />
    </Shell>
  );
}
