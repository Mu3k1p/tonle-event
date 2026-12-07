"use client";

type TelegramWebApp = {
  initData: string;
  ready?: () => void;
  expand?: () => void;
  colorScheme?: "light" | "dark";
};

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

// Returns Telegram initData when inside a Mini App, a sentinel string
// when a browser dev session is active (the server falls back to the
// httpOnly dev cookies), or null when neither.
export function getTelegramInitData(): string | null {
  if (typeof window === "undefined") return null;
  const data = window.Telegram?.WebApp?.initData;
  if (data && data.length > 0) return data;
  if (window.localStorage?.getItem("tonle_dev_authed") === "1") {
    return "DEV";
  }
  return null;
}

export function readyTelegram() {
  if (typeof window === "undefined") return;
  const wa = window.Telegram?.WebApp;
  wa?.ready?.();
  wa?.expand?.();
}
