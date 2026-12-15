import { NextResponse } from "next/server";
import { z } from "zod";
import { MEDIA_COLUMNS, serializeMedia, type MediaRow } from "@/lib/journal/media-store";
import { journalDb } from "@/lib/journal/db";
import { requireJournalRole } from "@/lib/journal/session";

export const runtime = "nodejs";

const Body = z.object({
  mediaId: z.string().uuid(),
  alt: z.string().trim().max(300),
  caption: z.string().trim().max(500)
});

export async function POST(req: Request) {
  const guard = await requireJournalRole("editor", "author");
  if (!guard.ok) return guard.response;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  const { session } = guard;
  const db = journalDb();

  const current = await db.from("media").select("uploaded_by").eq("id", parsed.data.mediaId).eq("workspace_id", session.workspaceId).maybeSingle();
  if (!current.data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  // Authors may describe only their own uploads.
  if (session.role === "author" && current.data.uploaded_by !== session.userId) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data, error } = await db.from("media")
    .update({ alt_text: parsed.data.alt, caption: parsed.data.caption })
    .eq("id", parsed.data.mediaId).eq("workspace_id", session.workspaceId)
    .select(MEDIA_COLUMNS).single();
  if (error || !data) return NextResponse.json({ error: "save_failed" }, { status: 500 });
  return NextResponse.json({ media: serializeMedia(data as MediaRow) });
}
