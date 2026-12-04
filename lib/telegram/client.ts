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

export function getTelegramInitData(): string | null {
  if (typeof window === "undefined") return null;
  const data = window.Telegram?.WebApp?.initData;
  return data && data.length > 0 ? data : null;
}

export function readyTelegram() {
  if (typeof window === "undefined") return;
  const wa = window.Telegram?.WebApp;
  wa?.ready?.();
  wa?.expand?.();
}
