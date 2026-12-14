"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";

type Labels = {
  noBot: string; devTitle: string; devStep: string; devName: string; devContinue: string;
  notStaff: string; failed: string; working: string;
};

type Props = { botUsername: string; devLoginEnabled: boolean; labels: Labels };

declare global {
  interface Window {
    onJournalTelegramAuth?: (user: Record<string, string | number>) => void;
  }
}

export function SignIn({ botUsername, devLoginEnabled, labels }: Props) {
  const router = useRouter();
  const widgetBox = useRef<HTMLDivElement>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(async (body: unknown) => {
    setWorking(true);
    setError(null);
    const res = await fetch("/api/journal/auth/telegram", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    }).catch(() => null);
    setWorking(false);
    if (res?.ok) {
      router.replace("/journal/dashboard");
      router.refresh();
      return;
    }
    setError(res?.status === 403 ? labels.notStaff : labels.failed);
  }, [router, labels]);

  // Inside the Telegram Mini App: sign in straight away with its initData.
  useEffect(() => {
    const initData = window.Telegram?.WebApp?.initData;
    if (initData) void send({ initData });
  }, [send]);

  // On the web: Telegram's Login Widget.
  useEffect(() => {
    if (!botUsername || !widgetBox.current) return;
    window.onJournalTelegramAuth = (user) =>
      void send({ widget: Object.fromEntries(Object.entries(user).map(([k, v]) => [k, String(v)])) });
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.async = true;
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "large");
    script.setAttribute("data-radius", "8");
    script.setAttribute("data-request-access", "write");
    script.setAttribute("data-onauth", "onJournalTelegramAuth(user)");
    widgetBox.current.replaceChildren(script);
    return () => { delete window.onJournalTelegramAuth; };
  }, [botUsername, send]);

  return (
    <div className="flex flex-col gap-6">
      {botUsername ? <div ref={widgetBox} className="min-h-[48px]" /> : <p className="text-sm text-obsidian/70">{labels.noBot}</p>}

      {devLoginEnabled && (
        <div className="rounded-xl border border-dashed border-bronze/50 p-4">
          <p className="text-sm font-semibold text-obsidian">{labels.devTitle}</p>
          <p className="mt-1 text-sm text-obsidian/70">{labels.devStep}</p>
          <form className="mt-3 grid gap-2" onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void send({ dev: { secret: String(f.get("secret") ?? ""), telegramId: String(f.get("telegramId") ?? ""), firstName: String(f.get("firstName") ?? "") } });
          }}>
            <input name="secret" type="password" required autoComplete="off" placeholder="DEV_SECRET" aria-label="DEV_SECRET" className="rounded-lg border border-stone px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input name="telegramId" inputMode="numeric" required placeholder="Telegram ID" aria-label="Telegram ID" className="rounded-lg border border-stone px-3 py-2 text-sm" />
              <input name="firstName" required placeholder={labels.devName} aria-label={labels.devName} className="rounded-lg border border-stone px-3 py-2 text-sm" />
            </div>
            <Button type="submit" disabled={working}>{working ? labels.working : labels.devContinue}</Button>
          </form>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
