"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Footer } from "@/components/Footer";

export default function LanguagePage() {
  const { t, setLang } = useI18n();
  const router = useRouter();

  useEffect(() => {
    try {
      const saved = localStorage.getItem("tonle_lang");
      if (saved === "km" || saved === "en") {
        const consent = localStorage.getItem("tonle_consent") === "1";
        router.replace(consent ? "/home" : "/entry/consent");
      }
    } catch {}
  }, [router]);

  function pick(next: "km" | "en") {
    setLang(next);
    router.push("/entry/consent");
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-screen-sm flex-1 flex-col justify-center gap-6 px-6 py-10">
        <h1 className="text-center text-2xl font-semibold text-forest">
          {t("entry.language")}
        </h1>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => pick("km")}
            className="tap rounded-card bg-british px-5 py-4 text-lg text-ivory"
          >
            ខ្មែរ
          </button>
          <button
            type="button"
            onClick={() => pick("en")}
            className="tap rounded-card border border-forest bg-ivory px-5 py-4 text-lg text-forest"
          >
            English
          </button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
