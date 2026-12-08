"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import {
  ConfirmSheet,
  EmptyState,
  FormField,
  SkeletonCard,
  Textarea,
  useToast
} from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Announcement = {
  id: string;
  body: string;
  sent_at: string;
  author_name: string | null;
};

type EditDraft = { id: string; body: string };

export default function BroadcastPage() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState("");
  const [working, setWorking] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [edit, setEdit] = useState<EditDraft | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setLoading(false);
      return;
    }
    const res = await postJson("/api/announcements/list", { initData });
    if (res.ok) {
      const { announcements } = (await res.json()) as {
        announcements: Announcement[];
      };
      setItems(announcements);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const initData = getTelegramInitData();
    if (!initData || !body.trim()) return;
    setWorking(true);
    const res = await postJson("/api/announcements/create", {
      initData,
      body: body.trim()
    });
    setWorking(false);
    if (res.status === 403) {
      setForbidden(true);
      return;
    }
    if (!res.ok) {
      toast.show("danger", t("broadcast.failed"));
      return;
    }
    toast.show("success", t("broadcast.sent"));
    setBody("");
    void load();
  }

  async function saveEdit() {
    if (!edit) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const res = await postJson("/api/announcements/update", {
      initData,
      announcementId: edit.id,
      body: edit.body.trim()
    });
    setWorking(false);
    if (!res.ok) {
      toast.show("danger", t("common.tryAgain"));
      return;
    }
    toast.show("success", t("common.saved"));
    setEdit(null);
    void load();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setRemoving(true);
    const res = await postJson("/api/announcements/delete", {
      initData,
      announcementId: deleteTarget.id
    });
    setRemoving(false);
    if (res.ok) {
      toast.show("success", t("broadcast.deleted"));
      setDeleteTarget(null);
      void load();
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  return (
    <Shell title={t("broadcast.title")} sync="synced">
      {forbidden ? (
        <EmptyState title={t("broadcast.forbidden")} />
      ) : (
        <Card>
          <form onSubmit={send} className="flex flex-col gap-3">
            <FormField label={t("broadcast.messageLabel")}>
              {({ id, invalid }) => (
                <Textarea
                  id={id}
                  invalid={invalid}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={500}
                  rows={4}
                  placeholder={t("broadcast.placeholder")}
                />
              )}
            </FormField>
            <Button type="submit" disabled={!body.trim() || working}>
              {working ? t("broadcast.sending") : t("broadcast.send")}
            </Button>
          </form>
        </Card>
      )}

      {loading && <SkeletonCard />}
      {!loading && items.length === 0 && !forbidden && (
        <EmptyState
          title={t("broadcast.emptyTitle")}
          body={t("broadcast.emptyBody")}
        />
      )}

      {items.map((a) => (
        <Card key={a.id}>
          {edit?.id === a.id ? (
            <div className="flex flex-col gap-3">
              <FormField label={t("broadcast.messageLabel")}>
                {({ id }) => (
                  <Textarea
                    id={id}
                    value={edit.body}
                    onChange={(e) => setEdit({ ...edit, body: e.target.value })}
                    maxLength={500}
                    rows={4}
                  />
                )}
              </FormField>
              <div className="flex gap-2">
                <Button
                  onClick={() => void saveEdit()}
                  disabled={working || !edit.body.trim()}
                >
                  {working ? t("broadcast.sending") : t("common.save")}
                </Button>
                <Button variant="secondary" onClick={() => setEdit(null)}>
                  {t("common.cancel")}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <p className="whitespace-pre-line text-sm text-obsidian">{a.body}</p>
              <p className="mt-1 text-xs text-obsidian/60">
                {a.author_name ? `${a.author_name} · ` : ""}
                {new Date(a.sent_at).toLocaleString()}
              </p>
              {!forbidden && (
                <div className="mt-2 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setEdit({ id: a.id, body: a.body })}
                    className="tap text-sm text-forest underline"
                  >
                    {t("common.edit")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(a)}
                    className="tap text-sm text-danger underline"
                  >
                    {t("common.delete")}
                  </button>
                </div>
              )}
            </>
          )}
        </Card>
      ))}

      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>

      <ConfirmSheet
        open={deleteTarget !== null}
        title={t("broadcast.confirmDeleteTitle")}
        body={t("broadcast.confirmDeleteBody")}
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
