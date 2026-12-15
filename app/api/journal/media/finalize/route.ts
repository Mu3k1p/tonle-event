import { NextResponse } from "next/server";
import { z } from "zod";
import { processUpload } from "@/lib/journal/media";
import { MEDIA_COLUMNS, serializeMedia, supabaseMediaStore, type MediaRow } from "@/lib/journal/media-store";
import { journalDb } from "@/lib/journal/db";
import { requireJournalRole } from "@/lib/journal/session";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  path: z.string().max(80),
  originalName: z.string().trim().max(255).optional(),
  alt: z.string().trim().max(300).default(""),
  caption: z.string().trim().max(500).default("")
});

const MESSAGES: Record<string, number> = { bad_path: 400, missing: 404, too_large: 413, not_an_image: 415, wrong_type: 415, too_many_pixels: 413 };

export async function POST(req: Request) {
  const guard = await requireJournalRole("editor", "author");
  if (!guard.ok) return guard.response;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  const { path, originalName, alt, caption } = parsed.data;
  const { session } = guard;

  const db = journalDb();
  const existing = await db.from("media").select("id").eq("path", path).maybeSingle();
  if (existing.data) return NextResponse.json({ error: "already_finalized" }, { status: 409 });

  const result = await processUpload(supabaseMediaStore(), path);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: MESSAGES[result.error] ?? 400 });

  const { info } = result;
  const { data, error } = await db.from("media").insert({
    workspace_id: session.workspaceId, path, original_name: originalName ?? null, file_type: info.fileType,
    width: info.width, height: info.height, size_bytes: info.sizeBytes, renditions: info.renditions,
    alt_text: alt, caption, uploaded_by: session.userId
  }).select(MEDIA_COLUMNS).single();
  if (error || !data) return NextResponse.json({ error: "save_failed" }, { status: 500 });

  await db.from("activity_log").insert({
    workspace_id: session.workspaceId, actor_user_id: session.userId, verb: "media.uploaded",
    target_type: "media", target_id: data.id, target_label: originalName ?? path
  });
  return NextResponse.json({ media: serializeMedia(data as MediaRow) });
}
