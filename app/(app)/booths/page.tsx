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
  SkeletonCard,
  Textarea,
  useToast
} from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Booth = {
  id: string;
  name: string;
  sponsor_name: string | null;
  description: string | null;
  location: string | null;
  logo_url: string | null;
  website_url: string | null;
  order_index: number;
};

type Role = "owner" | "organizer" | "stop_lead" | "crew" | "attendee" | "sponsor";

type Draft = {
  id: string | null;
  name: string;
  sponsorName: string;
  description: string;
  location: string;
  logoUrl: string;
  websiteUrl: string;
};

const EMPTY_DRAFT: Draft = {
  id: null,
  name: "",
  sponsorName: "",
  description: "",
  location: "",
  logoUrl: "",
  websiteUrl: ""
};

export default function BoothsPage() {
  const { t } = useI18n();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [booths, setBooths] = useState<Booth[]>([]);
  const [role, setRole] = useState<Role | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [working, setWorking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Booth | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setLoading(false);
      return;
    }
    const [listRes, meRes] = await Promise.all([
      postJson("/api/booths/list", { initData }),
      postJson("/api/me", { initData })
    ]);
    if (listRes.ok) {
      const { booths: b } = (await listRes.json()) as { booths: Booth[] };
      setBooths(b);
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

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const isUpdate = Boolean(draft.id);
    const str = (v: string) => (v.trim() === "" ? (isUpdate ? null : undefined) : v.trim());
    const body: Record<string, unknown> = {
      initData,
      name: draft.name.trim(),
      sponsorName: str(draft.sponsorName),
      description: str(draft.description),
      location: str(draft.location),
      logoUrl: str(draft.logoUrl),
      websiteUrl: str(draft.websiteUrl)
    };
    const res = isUpdate
      ? await postJson("/api/booths/update", { ...body, boothId: draft.id })
      : await postJson("/api/booths/create", body);
    setWorking(false);
    if (!res.ok) {
      toast.show("danger", t("common.tryAgain"));
      return;
    }
    toast.show("success", isUpdate ? t("common.saved") : t("booths.added"));
    setDraft(null);
    void load();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setRemoving(true);
    const res = await postJson("/api/booths/delete", {
      initData,
      boothId: deleteTarget.id
    });
    setRemoving(false);
    if (res.ok) {
      toast.show("success", t("booths.deleted"));
      setDeleteTarget(null);
      void load();
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  return (
    <Shell title={t("booths.title")} sync="synced">
      {loading && (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      )}

      {!loading && booths.length === 0 && !draft && (
        <EmptyState
          title={canManage ? t("booths.emptyOrganizer") : t("booths.empty")}
          body={canManage ? t("booths.emptyBody") : undefined}
          action={
            canManage ? (
              <Button onClick={() => setDraft(EMPTY_DRAFT)}>
                {t("booths.add")}
              </Button>
            ) : null
          }
        />
      )}

      {booths.map((b) => (
        <Card key={b.id} className="shadow-e1">
          <div className="flex items-start gap-3">
            {b.logo_url && (
              <img
                src={b.logo_url}
                alt=""
                className="h-14 w-14 shrink-0 rounded-card object-cover"
                loading="lazy"
              />
            )}
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-semibold text-forest">{b.name}</h3>
              {b.sponsor_name && (
                <div className="mt-1">
                  <Badge tone="bronze">{b.sponsor_name}</Badge>
                </div>
              )}
              {b.description && (
                <p className="mt-2 whitespace-pre-line text-sm text-obsidian">
                  {b.description}
                </p>
              )}
              {b.location && (
                <p className="mt-1 text-xs text-obsidian/60">{b.location}</p>
              )}
              {b.website_url && (
                <a
                  href={b.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-sm text-forest underline"
                >
                  {t("booths.openWebsite")}
                </a>
              )}
            </div>
          </div>
          {canManage && (
            <div className="mt-3 flex gap-3">
              <Button
                variant="secondary"
                onClick={() =>
                  setDraft({
                    id: b.id,
                    name: b.name,
                    sponsorName: b.sponsor_name ?? "",
                    description: b.description ?? "",
                    location: b.location ?? "",
                    logoUrl: b.logo_url ?? "",
                    websiteUrl: b.website_url ?? ""
                  })
                }
              >
                {t("common.edit")}
              </Button>
              <button
                type="button"
                onClick={() => setDeleteTarget(b)}
                className="tap text-sm text-danger underline"
              >
                {t("common.delete")}
              </button>
            </div>
          )}
        </Card>
      ))}

      {canManage && booths.length > 0 && !draft && (
        <Card>
          <Button onClick={() => setDraft(EMPTY_DRAFT)}>{t("booths.add")}</Button>
        </Card>
      )}

      {draft && (
        <Card className="shadow-e2">
          <form onSubmit={save} className="flex flex-col gap-3">
            <FormField label={t("booths.name")}>
              {({ id }) => (
                <Input
                  id={id}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  maxLength={80}
                  required
                />
              )}
            </FormField>
            <FormField label={t("booths.sponsor")} optional>
              {({ id }) => (
                <Input
                  id={id}
                  value={draft.sponsorName}
                  onChange={(e) =>
                    setDraft({ ...draft, sponsorName: e.target.value })
                  }
                  maxLength={80}
                />
              )}
            </FormField>
            <FormField label={t("booths.description")} optional>
              {({ id }) => (
                <Textarea
                  id={id}
                  value={draft.description}
                  onChange={(e) =>
                    setDraft({ ...draft, description: e.target.value })
                  }
                  maxLength={500}
                />
              )}
            </FormField>
            <FormField label={t("booths.location")} optional>
              {({ id }) => (
                <Input
                  id={id}
                  value={draft.location}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                  maxLength={200}
                />
              )}
            </FormField>
            <FormField label={t("booths.logoUrl")} optional>
              {({ id }) => (
                <Input
                  id={id}
                  type="url"
                  placeholder="https://"
                  value={draft.logoUrl}
                  onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })}
                  maxLength={500}
                />
              )}
            </FormField>
            <FormField label={t("booths.websiteUrl")} optional>
              {({ id }) => (
                <Input
                  id={id}
                  type="url"
                  placeholder="https://"
                  value={draft.websiteUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, websiteUrl: e.target.value })
                  }
                  maxLength={500}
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
        title={t("booths.confirmDeleteTitle")}
        body={deleteTarget ? t("booths.confirmDeleteBody", { name: deleteTarget.name }) : ""}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        danger
        busy={removing}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Shell>
  );
}
