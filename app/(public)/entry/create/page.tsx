"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Card } from "@/components/Card";
import { Button, ButtonLink } from "@/components/Button";
import { Footer } from "@/components/Footer";
import { LanguageToggle } from "@/components/LanguageToggle";
import { getTelegramInitData, readyTelegram } from "@/lib/telegram/client";

type Created = { id: string; name: string; join_code: string };

export default function CreatePage() {
  const { t } = useI18n();
  const router = useRouter();
  const [name, setName] = useState("");
  const [state, setState] = useState<"idle" | "submitting" | "done" | "error">(
    "idle"
  );
  const [created, setCreated] = useState<Created | null>(null);
  const [hasTelegram, setHasTelegram] = useState(true);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [debug, setDebug] = useState<string>("boot");

  useEffect(() => {
    readyTelegram();
    const init = getTelegramInitData();
    setHasTelegram(init !== null);
    setDebug(
      init
        ? `telegram:yes (${init.length} chars)`
        : typeof window !== "undefined" && window.Telegram?.WebApp
          ? "telegram:sdk_loaded_but_no_initData"
          : "telegram:no_sdk (open via Mini App, not browser)"
    );
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setDebug("submit:pressed");
    const initData = getTelegramInitData();
    if (!initData) {
      setDebug("submit:no_initData");
      setErrorDetail("No Telegram initData on this device.");
      setState("error");
      return;
    }
    setState("submitting");
    setErrorDetail(null);
    setDebug("submit:posting");
    try {
      const res = await fetch("/api/workspaces/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ initData, name: name.trim(), kind: "simple" })
      });
      setDebug(`submit:status_${res.status}`);
      const bodyText = await res.text();
      if (!res.ok) {
        setErrorDetail(`${res.status} ${bodyText.slice(0, 200)}`);
        setState("error");
        return;
      }
      const { workspace } = JSON.parse(bodyText) as { workspace: Created };
      setCreated(workspace);
      setState("done");
      setDebug("submit:done");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      setDebug(`submit:threw ${msg}`);
      setErrorDetail(msg);
      setState("error");
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-screen-sm items-center justify-between px-4 py-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="tap text-sm text-forest"
        >
          {t("common.back")}
        </button>
        <LanguageToggle />
      </header>

      <main className="mx-auto flex w-full max-w-screen-sm flex-1 flex-col gap-6 px-6 py-6">
        <div className="rounded-pill bg-stone/40 px-3 py-1 text-center font-mono text-xs text-obsidian">
          dbg: {debug} · state: {state}
        </div>
        {state === "done" && created ? (
          <>
            <h1 className="text-2xl font-semibold text-forest">
              {t("create.successTitle")}
            </h1>
            <Card>
              <p className="text-sm text-obsidian/70">{created.name}</p>
              <p className="mt-2 font-mono text-4xl tracking-[0.4em] text-forest">
                {created.join_code}
              </p>
              <p className="mt-4 text-sm leading-relaxed text-obsidian">
                {t("create.codeHint")}
              </p>
            </Card>
            <ButtonLink href="/home">{t("create.openHome")}</ButtonLink>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold text-forest">
              {t("create.title")}
            </h1>
            {!hasTelegram && (
              <Card>
                <p className="text-sm leading-relaxed text-obsidian">
                  {t("create.noTelegram")}
                </p>
              </Card>
            )}
            <form onSubmit={submit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-2">
                <span className="text-sm text-obsidian/70">
                  {t("create.nameLabel")}
                </span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  required
                  placeholder={t("create.namePlaceholder")}
                  className="tap rounded-card border border-stone bg-ivory px-4 text-base"
                  aria-label={t("create.nameLabel")}
                />
              </label>
              {state === "error" && (
                <div className="text-sm text-bronze">
                  <p>{t("create.failed")}</p>
                  {errorDetail && (
                    <p className="mt-1 break-all font-mono text-xs opacity-80">
                      {errorDetail}
                    </p>
                  )}
                </div>
              )}
              <Button
                type="submit"
                disabled={!hasTelegram || !name.trim() || state === "submitting"}
              >
                {state === "submitting" ? t("create.working") : t("create.submit")}
              </Button>
            </form>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
