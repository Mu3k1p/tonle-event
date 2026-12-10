"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Badge, EmptyState, SkeletonCard } from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Sponsor = {
  id: string;
  name: string;
  logo_url: string | null;
  tier_label: string | null;
  booth_id: string | null;
};
type Booth = {
  id: string;
  name: string;
  sponsor_name: string | null;
  description: string | null;
  location: string | null;
  logo_url: string | null;
  website_url: string | null;
};
type Payload = {
  sponsor: Sponsor | null;
  booth: Booth | null;
  totals: { checkIns: number; feedback: number } | null;
};

export default function SponsorPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [state, setState] = useState<"loading" | "idle" | "forbidden">("loading");

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    const res = await postJson("/api/sponsors/me", { initData });
    if (res.status === 403) {
      setState("forbidden");
      return;
    }
    if (!res.ok) {
      setState("idle");
      return;
    }
    setData((await res.json()) as Payload);
    setState("idle");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === "loading") {
    return (
      <Shell title={t("sponsor.title")} sync="synced">
        <SkeletonCard />
        <SkeletonCard />
      </Shell>
    );
  }

  if (state === "forbidden") {
    return (
      <Shell title={t("sponsor.title")} sync="synced">
        <EmptyState title={t("sponsor.forbidden")} />
      </Shell>
    );
  }

  if (!data?.sponsor) {
    return (
      <Shell title={t("sponsor.title")} sync="synced">
        <EmptyState title={t("sponsor.noSponsor")} />
        <Card>
          <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
        </Card>
      </Shell>
    );
  }

  const { sponsor, booth, totals } = data;

  return (
    <Shell title={sponsor.name} sync="synced">
      <Card>
        <div className="flex items-center gap-3">
          {sponsor.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sponsor.logo_url}
              alt=""
              className="h-14 w-14 rounded-md object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold text-forest">
              {sponsor.name}
            </h2>
            {sponsor.tier_label && (
              <Badge tone="bronze">{sponsor.tier_label}</Badge>
            )}
          </div>
        </div>
      </Card>

      {totals && (
        <Card>
          <p className="text-xs uppercase tracking-wider text-obsidian/50">
            {t("sponsor.overview")}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-4">
            <div>
              <p className="text-2xl font-semibold text-forest">
                {totals.checkIns}
              </p>
              <p className="text-xs text-obsidian/60">{t("sponsor.checkIns")}</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-forest">
                {totals.feedback}
              </p>
              <p className="text-xs text-obsidian/60">{t("sponsor.feedback")}</p>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <p className="text-xs uppercase tracking-wider text-obsidian/50">
          {t("sponsor.yourBooth")}
        </p>
        {booth ? (
          <div className="mt-2 space-y-2">
            <h3 className="text-base font-semibold text-forest">{booth.name}</h3>
            {booth.location && (
              <p className="text-sm text-obsidian/70">{booth.location}</p>
            )}
            {booth.description && (
              <p className="text-sm text-obsidian">{booth.description}</p>
            )}
            {booth.website_url && (
              <a
                href={booth.website_url}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-british underline"
              >
                {t("sponsor.visit")}
              </a>
            )}
          </div>
        ) : (
          <p className="mt-2 text-sm text-obsidian/60">{t("sponsor.noBooth")}</p>
        )}
      </Card>

      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>
    </Shell>
  );
}
