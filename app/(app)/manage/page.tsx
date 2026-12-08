"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/provider";
import { Shell } from "@/components/Shell";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import {
  Badge,
  ConfirmSheet,
  EmptyState,
  FormField,
  Select,
  SkeletonCard,
  useToast
} from "@/components/ui";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";

type Role =
  | "owner"
  | "organizer"
  | "stop_lead"
  | "crew"
  | "attendee"
  | "sponsor";
type Status = "active" | "pending" | "revoked";

type Member = {
  membership_id: string;
  role: Role;
  status: Status;
  joined_at: string;
  user_id: string | null;
  name: string;
  username: string | null;
  is_me: boolean;
};

type Stop = { id: string; name: string; lead_user_id: string | null };

const ROLES: Role[] = [
  "attendee",
  "crew",
  "stop_lead",
  "sponsor",
  "organizer",
  "owner"
];

export default function ManagePage() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [stops, setStops] = useState<Stop[]>([]);
  const [state, setState] = useState<"loading" | "idle" | "forbidden">("loading");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<Member | null>(null);

  const load = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) {
      setState("forbidden");
      return;
    }
    const res = await postJson("/api/members/list", { initData });
    if (res.status === 403) {
      setState("forbidden");
      return;
    }
    if (!res.ok) {
      setState("idle");
      return;
    }
    const data = (await res.json()) as { members: Member[]; stops: Stop[] };
    setMembers(data.members);
    setStops(data.stops);
    setState("idle");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(
    m: Member,
    body: Partial<{ role: Role; status: Status; stopId: string | null }>,
    successMsg?: string
  ) {
    const initData = getTelegramInitData();
    if (!initData) return;
    setSavingId(m.membership_id);
    const res = await postJson("/api/members/update", {
      initData,
      membershipId: m.membership_id,
      ...body
    });
    setSavingId(null);
    if (res.ok) {
      if (successMsg) toast.show("success", successMsg);
      void load();
    } else {
      toast.show("danger", t("common.tryAgain"));
    }
  }

  if (state === "loading") {
    return (
      <Shell title={t("manage.title")} sync="synced">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </Shell>
    );
  }

  if (state === "forbidden") {
    return (
      <Shell title={t("manage.title")} sync="synced">
        <EmptyState title={t("manage.forbidden")} />
      </Shell>
    );
  }

  const currentLeadStopId = (userId: string | null) =>
    userId ? stops.find((s) => s.lead_user_id === userId)?.id ?? "" : "";

  const pendingCount = members.filter((m) => m.status === "pending").length;

  return (
    <Shell title={t("manage.title")} sync="synced">
      <Card>
        <p className="text-xs uppercase tracking-wider text-obsidian/50">
          {t("manage.subtitle")}
        </p>
        <p className="mt-1 text-sm text-obsidian">
          {t("manage.count", { count: members.length })}
          {pendingCount > 0 && (
            <>
              {" · "}
              <Badge tone="warning">
                {t("manage.pendingCount", { count: pendingCount })}
              </Badge>
            </>
          )}
        </p>
      </Card>

      {members.length === 0 && (
        <EmptyState title={t("manage.emptyTitle")} body={t("manage.emptyBody")} />
      )}

      {members.map((m) => {
        const leadFor = currentLeadStopId(m.user_id);
        return (
          <Card key={m.membership_id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-obsidian">
                  {m.name}
                  {m.is_me && (
                    <span className="ml-2 inline-block">
                      <Badge tone="forest">{t("manage.you")}</Badge>
                    </span>
                  )}
                </p>
                {m.username && (
                  <p className="text-xs text-obsidian/60">@{m.username}</p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <Badge tone="neutral">{t(`manage.roles.${m.role}`)}</Badge>
                  {m.status === "pending" && (
                    <Badge tone="warning">{t("manage.status.pending")}</Badge>
                  )}
                  {m.status === "revoked" && (
                    <Badge tone="danger">{t("manage.status.revoked")}</Badge>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-3">
              <FormField label={t("manage.role")}>
                {({ id }) => (
                  <Select
                    id={id}
                    value={m.role}
                    disabled={m.is_me || savingId === m.membership_id}
                    onChange={(e) =>
                      patch(m, { role: e.target.value as Role }, t("common.saved"))
                    }
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {t(`manage.roles.${r}`)}
                      </option>
                    ))}
                  </Select>
                )}
              </FormField>

              {m.role === "stop_lead" && stops.length > 0 && (
                <FormField label={t("manage.assignStop")}>
                  {({ id }) => (
                    <Select
                      id={id}
                      value={leadFor}
                      disabled={savingId === m.membership_id}
                      onChange={(e) =>
                        patch(m, { stopId: e.target.value || null }, t("common.saved"))
                      }
                    >
                      <option value="">{t("manage.noStop")}</option>
                      {stops.map((s) => (
                        <option
                          key={s.id}
                          value={s.id}
                          disabled={
                            !!s.lead_user_id &&
                            s.lead_user_id !== m.user_id &&
                            s.id !== leadFor
                          }
                        >
                          {s.name}
                          {s.lead_user_id && s.lead_user_id !== m.user_id
                            ? " · " + t("manage.taken")
                            : ""}
                        </option>
                      ))}
                    </Select>
                  )}
                </FormField>
              )}

              <div className="flex flex-wrap gap-3">
                {!m.is_me && m.status === "pending" && (
                  <Button
                    onClick={() =>
                      patch(m, { status: "active" }, t("manage.approved"))
                    }
                    disabled={savingId === m.membership_id}
                  >
                    {t("manage.approve")}
                  </Button>
                )}
                {!m.is_me && m.status === "active" && (
                  <button
                    type="button"
                    onClick={() => setRevokeTarget(m)}
                    disabled={savingId === m.membership_id}
                    className="tap self-start text-sm text-danger underline"
                  >
                    {t("manage.revoke")}
                  </button>
                )}
                {!m.is_me && m.status === "revoked" && (
                  <button
                    type="button"
                    onClick={() => patch(m, { status: "active" }, t("manage.restored"))}
                    disabled={savingId === m.membership_id}
                    className="tap self-start text-sm text-forest underline"
                  >
                    {t("manage.restore")}
                  </button>
                )}
              </div>
            </div>
          </Card>
        );
      })}

      <Card>
        <Button onClick={() => router.push("/home")}>{t("common.back")}</Button>
      </Card>

      <ConfirmSheet
        open={revokeTarget !== null}
        title={t("manage.confirmRevokeTitle")}
        body={revokeTarget ? t("manage.confirmRevokeBody", { name: revokeTarget.name }) : ""}
        confirmLabel={t("manage.revoke")}
        cancelLabel={t("common.cancel")}
        danger
        busy={savingId !== null}
        onConfirm={async () => {
          if (!revokeTarget) return;
          await patch(revokeTarget, { status: "revoked" }, t("manage.revoked"));
          setRevokeTarget(null);
        }}
        onCancel={() => setRevokeTarget(null)}
      />
    </Shell>
  );
}
