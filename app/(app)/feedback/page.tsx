"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import {
  Badge,
  ConfirmSheet,
  EmptyState,
  FormField,
  Select,
  SkeletonCard,
  Textarea,
  useToast
} from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { enqueue } from "@/lib/offline/queue";
import { postJson } from "@/lib/api/client";

type Stop = { id: string; name: string; checked_in: boolean };

type MyFeedback = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  stop_id: string | null;
  stop_name: string | null;
};

export default function FeedbackPage() {
  const { t } = useI18n();
  const toast = useToast();
  const params = useSearchParams();
  const router = useRouter();
  const requested = params.get("stop");

  const [loading, setLoading] = useState(true);
  const [stops, setStops] = useState<Stop[]>([]);
  const [mine, setMine] = useState<MyFeedback[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(requested);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [working, setWorking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MyFeedback | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setLoading(false);
      return;
    }
    const [stopsRes, mineRes] = await Promise.all([
      postJson("/api/stops/list", { initData }),
      postJson("/api/feedback/mine", { initData })
    ]);
    if (stopsRes.ok) {
      const data = (await stopsRes.json()) as { stops: Stop[] };
      setStops(data.stops);
      if (!selectedId) {
        const firstChecked = data.stops.find((s) => s.checked_in);
        if (firstChecked) setSelectedId(firstChecked.id);
      }
    }
    if (mineRes.ok) {
      const { feedback } = (await mineRes.json()) as { feedback: MyFeedback[] };
      setMine(feedback);
    }
    setLoading(false);
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || rating === 0) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setWorking(true);
    const result = await enqueue("/api/feedback/create", {
      initData,
      stopId: selectedId,
      rating,
      comment: comment.trim() || undefined
    });
    setWorking(false);
    if (result.ok) {
      toast.show("success", t("feedback.thanks"));
      setRating(0);
      setComment("");
      void load();
    } else if (!result.response) {
      toast.show("info", t("home.savedOffline"));
      setRating(0);
      setComment("");
    } else if (result.response.status === 409) {
      toast.show("danger", t("feedback.needCheckIn"));
    } else {
      toast.show("danger", t("feedback.failed"));
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const initData = getTelegramInitData();
    if (!initData) return;
    setRemoving(true);
    const res = await postJson("/api/feedback/delete", {
      initData,
      feedbackId: deleteTarget.id
    });
    setRemoving(false);
    if (res.ok) {
      toast.show("success", t("feedback.deleted"));
      setDeleteTarget(null);
      void load();
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  const available = stops.filter((s) => s.checked_in);

  if (loading) {
    return (
      <Shell title={t("feedback.title")} sync="synced">
        <SkeletonCard />
      </Shell>
    );
  }

  return (
    <Shell title={t("feedback.title")} sync="synced">
      {available.length === 0 ? (
        <EmptyState
          title={t("feedback.needCheckIn")}
          action={
            <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
          }
        />
      ) : (
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <FormField label={t("feedback.pickStop")}>
              {({ id }) => (
                <Select
                  id={id}
                  value={selectedId ?? ""}
                  onChange={(e) => setSelectedId(e.target.value || null)}
                  required
                >
                  <option value="">{t("feedback.pickStop")}</option>
                  {available.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              )}
            </FormField>
            <div>
              <p className="text-sm font-medium text-obsidian">
                {t("feedback.rating")}
              </p>
              <div className="mt-2 flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`${n}`}
                    className={`tap h-12 w-12 rounded-full border text-xl ${
                      rating >= n
                        ? "border-forest bg-forest text-ivory"
                        : "border-stone bg-ivory text-obsidian/50"
                    }`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
            <FormField label={t("feedback.commentLabel")} optional>
              {({ id }) => (
                <Textarea
                  id={id}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={500}
                  placeholder={t("feedback.commentPlaceholder")}
                />
              )}
            </FormField>
            <Button type="submit" disabled={rating === 0 || !selectedId || working}>
              {working ? t("feedback.saving") : t("feedback.submit")}
            </Button>
          </form>
        </Card>
      )}

      {mine.length > 0 && (
        <Card>
          <p className="text-xs uppercase tracking-wider text-obsidian/50">
            {t("feedback.history")}
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {mine.map((f) => (
              <li
                key={f.id}
                className="rounded-card border border-stone bg-ivory p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-forest">
                    {f.stop_name ?? t("roster.unknown")}
                  </p>
                  <Badge tone="forest">{"★".repeat(f.rating)}</Badge>
                </div>
                {f.comment && (
                  <p className="mt-1 whitespace-pre-line text-sm text-obsidian">
                    {f.comment}
                  </p>
                )}
                <div className="mt-2 flex items-center justify-between">
                  <p className="text-xs text-obsidian/60">
                    {new Date(f.created_at).toLocaleString()}
                  </p>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(f)}
                    className="tap text-sm text-danger underline"
                  >
                    {t("common.delete")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ConfirmSheet
        open={deleteTarget !== null}
        title={t("feedback.confirmDeleteTitle")}
        body={t("feedback.confirmDeleteBody")}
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
