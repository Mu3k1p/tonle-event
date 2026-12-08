import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  feedbackId: z.string().uuid()
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const supabase = supabaseService();
  const session = await resolveSession(
    parsed.data.initData,
    supabase,
    parsed.data.workspaceId
  );
  if (!session.ok) {
    return NextResponse.json({ error: session.error }, { status: session.status });
  }
  const { workspaceId, userId } = session.context;

  // Only the author can delete, and only within their workspace.
  const { data: target } = await supabase
    .from("feedback")
    .select("id, workspace_id, user_id")
    .eq("id", parsed.data.feedbackId)
    .maybeSingle();
  if (!target || target.workspace_id !== workspaceId || target.user_id !== userId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  // Remove the raffle ticket this feedback earned so draw stays honest.
  await supabase
    .from("raffle_tickets")
    .delete()
    .eq("source", "feedback")
    .eq("source_id", target.id);

  const { error } = await supabase.from("feedback").delete().eq("id", target.id);
  if (error) {
    return NextResponse.json(
      { error: "delete_failed", detail: error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
