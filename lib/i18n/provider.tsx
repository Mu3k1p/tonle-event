"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import km from "./km.json";
import en from "./en.json";

export type Lang = "km" | "en";
export type Dict = typeof km;

const dicts: Record<Lang, Dict> = { km, en };

type Vars = Record<string, string | number>;

type Ctx = {
  lang: Lang;
  t: (path: string, vars?: Vars) => string;
  setLang: (next: Lang) => void;
};

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({
  children,
  initialLang
}: {
  children: React.ReactNode;
  initialLang: Lang;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    document.documentElement.lang = next;
    document.cookie = `tonle_lang=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    try {
      localStorage.setItem("tonle_lang", next);
    } catch {}
  }, []);

  // Telegram WebView sometimes isolates cookies; mirror the cookie from
  // localStorage on boot so the choice sticks across launches.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("tonle_lang");
      if (saved === "km" || saved === "en") {
        if (saved !== lang) setLangState(saved);
        document.documentElement.lang = saved;
        if (!document.cookie.includes("tonle_lang=")) {
          document.cookie = `tonle_lang=${saved}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
        }
      } else {
        localStorage.setItem("tonle_lang", lang);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const t = useCallback(
    (path: string, vars?: Vars) => {
      const dict = dicts[lang] as unknown as Record<string, unknown>;
      const parts = path.split(".");
      let node: unknown = dict;
      for (const p of parts) {
        if (node && typeof node === "object" && p in (node as Record<string, unknown>)) {
          node = (node as Record<string, unknown>)[p];
        } else {
          return path;
        }
      }
      if (typeof node !== "string") return path;
      if (!vars) return node;
      return node.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) =>
        k in vars ? String(vars[k]) : `{{${k}}}`
      );
    },
    [lang]
  );

  const value = useMemo<Ctx>(() => ({ lang, t, setLang }), [lang, t, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
