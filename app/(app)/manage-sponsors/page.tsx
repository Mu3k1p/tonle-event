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
  FormField,
  Input,
  Select,
  SkeletonCard,
  useToast
} from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Sponsor = {
  id: string;
  name: string;
  logo_url: string | null;
  tier_label: string | null;
  booth_id: string | null;
  code: string;
  created_at: string;
};

type Booth = { id: string; name: string };

type Draft = {
  id: string | null;
  name: string;
  logoUrl: string;
  tierLabel: string;
  boothId: string;
};

const EMPTY: Draft = { id: null, name: "", logoUrl: "", tierLabel: "", boothId: "" };

export default function ManageSponsorsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [booths, setBooths] = useState<Booth[]>([]);
  const [allowed, setAllowed] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [working, setWorking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Sponsor | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setLoading(false);
      return;
    }
    const [meRes, sponsorsRes, boothsRes] = await Promise.all([
      postJson("/api/me", { initData }),
      postJson("/api/sponsors/list", { initData }),
      postJson("/api/booths/list", { initData })
    ]);
    if (meRes.ok) {
      const { workspace } = await meRes.json();
      setAllowed(workspace?.role === "owner");
    }
    if (sponsorsRes.ok) {
      const { sponsors: s } = (await sponsorsRes.json()) as { sponsors: Sponsor[] };
      setSponsors(s);
    }
    if (boothsRes.ok) {
      const { booths: b } = (await boothsRes.json()) as { booths: Booth[] };
      setBooths(b);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const isUpdate = Boolean(draft.id);
    const trimOrNull = (v: string) => (v.trim() === "" ? null : v.trim());
    const trimOrUndef = (v: string) => (v.trim() === "" ? undefined : v.trim());
    const body: Record<string, unknown> = isUpdate
      ? {
          initData,
          sponsorId: draft.id,
          name: draft.name.trim(),
          logoUrl: trimOrNull(draft.logoUrl),
          tierLabel: trimOrNull(draft.tierLabel),
          boothId: draft.boothId === "" ? null : draft.boothId
        }
      : {
          initData,
          name: draft.name.trim(),
          logoUrl: trimOrUndef(draft.logoUrl),
          tierLabel: trimOrUndef(draft.tierLabel),
          boothId: draft.boothId === "" ? undefined : draft.boothId
        };
    const res = await postJson(
      isUpdate ? "/api/sponsors/update" : "/api/sponsors/create",
      body
    );
    setWorking(false);
    if (!res.ok) {
      toast.show("danger", t("common.tryAgain"));
      return;
    }
    toast.show("success", t("common.saved"));
    setDraft(null);
    void load();
  }

  async function rotate(s: Sponsor) {
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await postJson("/api/sponsors/rotate-code", {
      initData,
      sponsorId: s.id
    });
    if (!res.ok) {
      toast.show("danger", t("common.tryAgain"));
      return;
    }
    toast.show("success", t("common.saved"));
    void load();
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.show("success", t("common.copied"));
    } catch {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setRemoving(true);
    const res = await postJson("/api/sponsors/delete", {
      initData,
      sponsorId: deleteTarget.id
    });
    setRemoving(false);
    if (res.ok) {
      toast.show("success", t("common.saved"));
      setDeleteTarget(null);
      void load();
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  if (!loading && !allowed) {
    return (
      <Shell title={t("sponsor.manageTitle")} sync="synced">
        <EmptyState title={t("settings.onlyOwner")} />
        <Card>
          <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell title={t("sponsor.manageTitle")} sync="synced">
      {loading && (
        <>
          <SkeletonCard />
          <SkeletonCard />
        </>
      )}

      {!loading && sponsors.length === 0 && !draft && (
        <EmptyState
          title={t("sponsor.manageEmpty")}
          body={t("sponsor.manageEmptyBody")}
          action={<Button onClick={() => setDraft(EMPTY)}>{t("sponsor.add")}</Button>}
        />
      )}

      {sponsors.map((s) => {
        const boothName = booths.find((b) => b.id === s.booth_id)?.name;
        return (
          <Card key={s.id}>
            <div className="flex items-start gap-3">
              {s.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={s.logo_url}
                  alt=""
                  className="h-12 w-12 shrink-0 rounded-md object-cover"
                  loading="lazy"
                />
              )}
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-semibold text-forest">
                  {s.name}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {s.tier_label && <Badge tone="bronze">{s.tier_label}</Badge>}
                  {boothName && <Badge tone="forest">{boothName}</Badge>}
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-md bg-stone/40 p-3">
              <p className="text-xs uppercase tracking-wider text-obsidian/50">
                {t("sponsor.codeLabel")}
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-lg tracking-widest text-forest">
                  {s.code}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copy(s.code)}
                    className="tap text-sm font-medium text-forest underline"
                  >
                    {t("common.copy")}
                  </button>
                  <button
                    type="button"
                    onClick={() => rotate(s)}
                    className="tap text-sm font-medium text-bronze underline"
                  >
                    {t("sponsor.rotateCode")}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-3 flex gap-3">
              <Button
                variant="secondary"
                onClick={() =>
                  setDraft({
                    id: s.id,
                    name: s.name,
                    logoUrl: s.logo_url ?? "",
                    tierLabel: s.tier_label ?? "",
                    boothId: s.booth_id ?? ""
                  })
                }
              >
                {t("common.edit")}
              </Button>
              <button
                type="button"
                onClick={() => setDeleteTarget(s)}
                className="tap text-sm text-danger underline"
              >
                {t("common.delete")}
              </button>
            </div>
          </Card>
        );
      })}

      {!loading && sponsors.length > 0 && !draft && (
        <Card>
          <Button onClick={() => setDraft(EMPTY)}>{t("sponsor.add")}</Button>
        </Card>
      )}

      {draft && (
        <Card className="shadow-e2">
          <form onSubmit={save} className="flex flex-col gap-3">
            <FormField label={t("sponsor.nameLabel")}>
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
            <FormField label={t("sponsor.tierLabel")} optional>
              {({ id }) => (
                <Input
                  id={id}
                  value={draft.tierLabel}
                  onChange={(e) =>
                    setDraft({ ...draft, tierLabel: e.target.value })
                  }
                  maxLength={40}
                />
              )}
            </FormField>
            <FormField label={t("sponsor.logoLabel")} optional>
              {({ id }) => (
                <Input
                  id={id}
                  type="url"
                  placeholder="https://"
                  value={draft.logoUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, logoUrl: e.target.value })
                  }
                  maxLength={500}
                />
              )}
            </FormField>
            <FormField label={t("sponsor.boothLabel")} optional>
              {({ id }) => (
                <Select
                  id={id}
                  value={draft.boothId}
                  onChange={(e) =>
                    setDraft({ ...draft, boothId: e.target.value })
                  }
                >
                  <option value="">{t("sponsor.noBoothOption")}</option>
                  {booths.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <div className="flex gap-2">
              <Button type="submit" disabled={working || !draft.name.trim()}>
                {working ? t("schedule.saving") : t("common.save")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDraft(null)}
              >
                {t("common.cancel")}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <ConfirmSheet
        open={deleteTarget !== null}
        title={t("sponsor.confirmDelete")}
        body={t("sponsor.confirmDeleteBody")}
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
