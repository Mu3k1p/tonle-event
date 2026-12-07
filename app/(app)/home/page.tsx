"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData, readyTelegram } from "@/lib/telegram/client";

type Me = { firstName: string; lastName?: string; username?: string };
type Workspace = {
  id: string;
  name: string;
  kind: "simple" | "tour" | "stop";
  join_code: string;
  role: string;
  member_count: number;
};

type State = "idle" | "loading" | "no-telegram" | "error";

export default function HomePage() {
  const { t } = useI18n();
  const [me, setMe] = useState<Me | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [state, setState] = useState<State>("idle");

  useEffect(() => {
    readyTelegram();
    const initData = getTelegramInitData();
    if (!initData) {
      setState("no-telegram");
      return;
    }
    setState("loading");

    const body = JSON.stringify({ initData });
    const opts = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body
    } as const;

    Promise.all([
      fetch("/api/me", opts).then(async (r) => {
        if (!r.ok) throw new Error(await r.text());
        return (await r.json()) as { user: Me };
      }),
      fetch("/api/workspaces/current", opts).then(async (r) => {
        if (!r.ok) throw new Error(await r.text());
        return (await r.json()) as { workspace: Workspace | null };
      })
    ])
      .then(([{ user }, { workspace: ws }]) => {
        setMe(user);
        setWorkspace(ws);
        setState("idle");
      })
      .catch(() => setState("error"));
  }, []);

  const headline = workspace
    ? workspace.name
    : me
      ? `${me.firstName}${me.lastName ? " " + me.lastName : ""}`
      : t("common.appName");

  return (
    <Shell title={t("home.title")} sync="synced">
      <Card>
        <p className="text-sm text-obsidian/70">{t("home.greeting")}</p>
        <h2 className="mt-1 text-xl font-semibold text-forest">{headline}</h2>
        {workspace ? (
          <p className="mt-1 text-sm text-obsidian/70">
            {t("home.memberCount", { count: workspace.member_count })}
            <span className="mx-2 text-obsidian/30">·</span>
            <span className="font-mono tracking-widest">
              {workspace.join_code}
            </span>
          </p>
        ) : null}
        <p className="mt-3 text-sm leading-relaxed text-obsidian">
          {state === "no-telegram"
            ? t("home.noTelegram")
            : state === "error"
              ? t("home.sessionError")
              : workspace
                ? t("home.stopPlaceholder")
                : t("home.emptyHint")}
        </p>
        <div className="mt-4">
          <Button>{t("home.checkInCta")}</Button>
        </div>
      </Card>
    </Shell>
  );
}
