import { NextResponse } from "next/server";
import { z } from "zod";
import { MEDIA_COLUMNS, serializeMedia, type MediaRow } from "@/lib/journal/media-store";
import { journalDb } from "@/lib/journal/db";
import { requireJournalRole } from "@/lib/journal/session";

export const runtime = "nodejs";

const PAGE_SIZE = 40;
const Body = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.number().int().min(1).max(1000).default(1),
  mine: z.boolean().default(false)
});

export async function POST(req: Request) {
  const guard = await requireJournalRole();
  if (!guard.ok) return guard.response;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  const { q, page, mine } = parsed.data;
  const { session } = guard;

  let query = journalDb().from("media").select(MEDIA_COLUMNS, { count: "exact" })
    .eq("workspace_id", session.workspaceId).order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) {
    const like = `%${q.replace(/[%_,()\\]/g, " ")}%`;
    query = query.or(`original_name.ilike.${like},alt_text.ilike.${like},caption.ilike.${like}`);
  }
  if (mine) query = query.eq("uploaded_by", session.userId);

  const { data, count, error } = await query;
  if (error) return NextResponse.json({ error: "list_failed" }, { status: 500 });
  return NextResponse.json({ items: (data as MediaRow[]).map(serializeMedia), total: count ?? 0, pageSize: PAGE_SIZE });
}
