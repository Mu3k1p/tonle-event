import type { SupabaseClient } from "@supabase/supabase-js";

export type AuditEntry = {
  workspaceId: string;
  actorUserId: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
};

// Fire-and-log: failures do not block the request they are auditing,
// but they must be surfaced in Vercel logs so we notice.
export async function recordAudit(
  supabase: SupabaseClient,
  entry: AuditEntry
): Promise<void> {
  const { error } = await supabase.from("audit_logs").insert({
    workspace_id: entry.workspaceId,
    actor_user_id: entry.actorUserId,
    action: entry.action,
    target_type: entry.targetType ?? null,
    target_id: entry.targetId ?? null,
    metadata: entry.metadata ?? null
  });
  if (error) {
    console.error("[audit] failed to record", entry.action, error.message);
  }
}
