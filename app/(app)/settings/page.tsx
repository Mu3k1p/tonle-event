"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { FormField, Input, useToast } from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Role = "owner" | "organizer" | "stop_lead" | "crew" | "attendee" | "sponsor";

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [role, setRole] = useState<Role | null>(null);
  const [wsName, setWsName] = useState("");
  const [draftName, setDraftName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    const [meRes, currRes] = await Promise.all([
      postJson("/api/me", { initData }),
      postJson("/api/workspaces/current", { initData })
    ]);
    if (meRes.ok) {
      const { workspace } = await meRes.json();
      setRole(workspace?.role ?? null);
    }
    if (currRes.ok) {
      const { workspace } = await currRes.json();
      const name = workspace?.name ?? "";
      setWsName(name);
      setDraftName(name);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveName() {
    const initData = getTelegramInitData();
    if (!initData) return;
    const name = draftName.trim();
    if (!name || name === wsName) return;
    setSaving(true);
    const res = await postJson("/api/workspaces/update", { initData, name });
    setSaving(false);
    if (res.ok) {
      toast.show("success", t("common.saved"));
      setWsName(name);
    } else if (res.status === 403) {
      toast.show("danger", t("settings.onlyOwner"));
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  async function signOut() {
    try {
      localStorage.removeItem("tonle_dev_id");
      localStorage.removeItem("tonle_dev_name");
      localStorage.removeItem("tonle_dev_flag");
    } catch {}
    document.cookie = "tonle_dev_id=; path=/; max-age=0";
    document.cookie = "tonle_dev_name=; path=/; max-age=0";
    await fetch("/api/dev-login", { method: "DELETE" }).catch(() => {});
    router.replace("/dev-login");
  }

  return (
    <Shell title={t("settings.title")}>
      <Card>
        <h2 className="text-base font-semibold text-forest">
          {t("settings.language")}
        </h2>
        <div className="mt-3 flex gap-2">
          <Button
            variant={lang === "km" ? "primary" : "secondary"}
            onClick={() => setLang("km")}
          >
            ខ្មែរ
          </Button>
          <Button
            variant={lang === "en" ? "primary" : "secondary"}
            onClick={() => setLang("en")}
          >
            English
          </Button>
        </div>
      </Card>

      {role === "owner" && (
        <Card>
          <h2 className="text-base font-semibold text-forest">
            {t("settings.workspaceName")}
          </h2>
          <div className="mt-3 flex flex-col gap-3">
            <FormField label={t("settings.workspaceNameLabel")}>
              {({ id }) => (
                <Input
                  id={id}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  maxLength={80}
                />
              )}
            </FormField>
            <div>
              <Button
                onClick={() => void saveName()}
                disabled={saving || !draftName.trim() || draftName.trim() === wsName}
              >
                {saving ? t("schedule.saving") : t("common.save")}
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <h2 className="text-base font-semibold text-forest">
          {t("settings.account")}
        </h2>
        <p className="mt-2 text-sm text-obsidian/70">
          {t("settings.signOutHint")}
        </p>
        <div className="mt-3">
          <Button variant="secondary" onClick={signOut}>
            {t("settings.signOut")}
          </Button>
        </div>
      </Card>
    </Shell>
  );
}
