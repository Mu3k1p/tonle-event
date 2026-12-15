import { NextResponse } from "next/server";
import { z } from "zod";
import { canDelete, renditionPath } from "@/lib/journal/media";
import { supabaseMediaStore, whereUsed } from "@/lib/journal/media-store";
import { journalDb } from "@/lib/journal/db";
import { requireJournalRole } from "@/lib/journal/session";

export const runtime = "nodejs";

const Body = z.object({ mediaId: z.string().uuid() });

export async function POST(req: Request) {
  const guard = await requireJournalRole("editor", "author");
  if (!guard.ok) return guard.response;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  const { session } = guard;
  const db = journalDb();

  const { data: media } = await db.from("media").select("id, path, renditions, uploaded_by, original_name")
    .eq("id", parsed.data.mediaId).eq("workspace_id", session.workspaceId).maybeSingle();
  if (!media) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (session.role === "author" && media.uploaded_by !== session.userId) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const usages = await whereUsed(session.workspaceId, media.id);
  if (!canDelete(usages)) return NextResponse.json({ error: "in_use", usages }, { status: 409 });

  const { error } = await db.from("media").delete().eq("id", media.id).eq("workspace_id", session.workspaceId);
  if (error) return NextResponse.json({ error: "in_use" }, { status: 409 });
  await supabaseMediaStore().remove([media.path, ...(media.renditions as number[]).map((w) => renditionPath(media.path, w))]);
  await db.from("activity_log").insert({
    workspace_id: session.workspaceId, actor_user_id: session.userId, verb: "media.deleted",
    target_type: "media", target_id: media.id, target_label: media.original_name ?? media.path
  });
  return NextResponse.json({ ok: true });
}
