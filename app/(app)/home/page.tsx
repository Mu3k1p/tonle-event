"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getTelegramInitData, readyTelegram } from "@/lib/telegram/client";

type Me = { firstName: string; lastName?: string; username?: string };

export default function HomePage() {
  const { t } = useI18n();
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "no-telegram" | "error">(
    "idle"
  );

  useEffect(() => {
    readyTelegram();
    const initData = getTelegramInitData();
    if (!initData) {
      setState("no-telegram");
      return;
    }
    setState("loading");
    fetch("/api/me", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData })
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        const { user } = (await res.json()) as { user: Me };
        setMe(user);
        setState("idle");
      })
      .catch(() => setState("error"));
  }, []);

  return (
    <Shell title={t("home.title")} sync="synced">
      <Card>
        <p className="text-sm text-obsidian/70">{t("home.greeting")}</p>
        <h2 className="mt-1 text-xl font-semibold text-forest">
          {me ? `${me.firstName}${me.lastName ? " " + me.lastName : ""}` : "Tonle Events"}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-obsidian">
          {state === "no-telegram"
            ? "Open this inside your Telegram bot to see your verified name."
            : state === "error"
              ? "Could not verify your Telegram session. Reopen the Mini App."
              : t("home.stopPlaceholder")}
        </p>
        <div className="mt-4">
          <Button>{t("home.checkInCta")}</Button>
        </div>
      </Card>
      <Card>
        <p className="text-sm leading-relaxed text-obsidian">
          {t("home.emptyHint")}
        </p>
      </Card>
    </Shell>
  );
}
