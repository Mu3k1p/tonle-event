"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Announcement = {
  id: string;
  body: string;
  sent_at: string;
  author_name: string | null;
};

export default function BroadcastPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [items, setItems] = useState<Announcement[]>([]);
  const [body, setBody] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await postJson("/api/announcements/list", { initData });
    if (!res.ok) return;
    const { announcements } = (await res.json()) as {
      announcements: Announcement[];
    };
    setItems(announcements);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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
      setError(t("broadcast.failed"));
      return;
    }
    setBody("");
    void load();
  }

  return (
    <Shell title={t("broadcast.title")} sync="synced">
      {forbidden ? (
        <Card>
          <p className="text-sm text-obsidian">{t("broadcast.forbidden")}</p>
        </Card>
      ) : (
        <Card>
          <form onSubmit={send} className="flex flex-col gap-3">
            <label className="text-sm text-obsidian">
              {t("broadcast.messageLabel")}
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={500}
                rows={4}
                className="mt-1 w-full rounded-card border border-stone bg-ivory px-3 py-2"
                placeholder={t("broadcast.placeholder")}
              />
            </label>
            {error && (
              <p className="text-sm text-bronze" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={!body.trim() || working}>
              {working ? t("broadcast.sending") : t("broadcast.send")}
            </Button>
          </form>
        </Card>
      )}

      {items.map((a) => (
        <Card key={a.id}>
          <p className="text-sm text-obsidian">{a.body}</p>
          <p className="mt-1 text-xs text-obsidian/60">
            {a.author_name ? `${a.author_name} · ` : ""}
            {new Date(a.sent_at).toLocaleString()}
          </p>
          {!forbidden && (
            <div className="mt-2">
              <button
                type="button"
                onClick={async () => {
                  if (!confirm(t("broadcast.confirmDelete"))) return;
                  const initData = getTelegramInitData();
                  if (!initData) return;
                  const res = await postJson("/api/announcements/delete", {
                    initData,
                    announcementId: a.id
                  });
                  if (res.ok) void load();
                }}
                className="tap text-sm text-bronze underline"
              >
                {t("common.delete")}
              </button>
            </div>
          )}
        </Card>
      ))}

      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>
    </Shell>
  );
}
