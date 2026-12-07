"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData } from "@/lib/telegram/client";
import { enqueue } from "@/lib/offline/queue";

type Stop = {
  id: string;
  name: string;
  checked_in: boolean;
};

export default function FeedbackPage() {
  const { t } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const requested = params.get("stop");

  const [stops, setStops] = useState<Stop[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(requested);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [working, setWorking] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await fetch("/api/stops/list", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData })
    });
    if (!res.ok) return;
    const data = (await res.json()) as { stops: Stop[] };
    setStops(data.stops);
    if (!selectedId) {
      const firstChecked = data.stops.find((s) => s.checked_in);
      if (firstChecked) setSelectedId(firstChecked.id);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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
      setDone(true);
    } else if (!result.response) {
      setDone(true); // queued offline
    } else if (result.response.status === 409) {
      setError(t("feedback.needCheckIn"));
    } else {
      setError(t("feedback.failed"));
    }
  }

  const available = stops.filter((s) => s.checked_in);

  if (done) {
    return (
      <Shell title={t("feedback.title")} sync="synced">
        <Card>
          <h2 className="text-lg font-semibold text-forest">
            {t("feedback.thanks")}
          </h2>
          <p className="mt-2 text-sm text-obsidian">{t("feedback.ticketAwarded")}</p>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => router.push("/home")}>
              {t("common.back")}
            </Button>
            <Button
              onClick={() => {
                setDone(false);
                setRating(0);
                setComment("");
              }}
            >
              {t("feedback.another")}
            </Button>
          </div>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell title={t("feedback.title")} sync="synced">
      {available.length === 0 ? (
        <Card>
          <p className="text-sm text-obsidian">{t("feedback.needCheckIn")}</p>
          <div className="mt-3">
            <Button onClick={() => router.push("/home")}>
              {t("common.back")}
            </Button>
          </div>
        </Card>
      ) : (
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <label className="text-sm text-obsidian">
              {t("feedback.pickStop")}
              <select
                value={selectedId ?? ""}
                onChange={(e) => setSelectedId(e.target.value || null)}
                className="tap mt-1 w-full rounded-card border border-stone bg-ivory px-3"
                required
              >
                <option value="">{t("feedback.pickStop")}</option>
                {available.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <p className="text-sm text-obsidian">{t("feedback.rating")}</p>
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
            <label className="text-sm text-obsidian">
              {t("feedback.commentLabel")}
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={500}
                rows={3}
                className="mt-1 w-full rounded-card border border-stone bg-ivory px-3 py-2"
                placeholder={t("feedback.commentPlaceholder")}
              />
            </label>
            {error && (
              <p className="text-sm text-bronze" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={rating === 0 || !selectedId || working}>
              {working ? t("feedback.saving") : t("feedback.submit")}
            </Button>
          </form>
        </Card>
      )}
    </Shell>
  );
}
