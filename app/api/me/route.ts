import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().default(""),
  workspaceId: z.string().uuid().optional()
});

// Lightweight session read. Pages that only need to know who the caller
// is and what role they have in the active workspace use this instead of
// the heavier /api/workspaces/current.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const session = await resolveSession(
    parsed.data.initData,
    supabaseService(),
    parsed.data.workspaceId
  );
  if (!session.ok) {
    if (session.error === "no_workspace") {
      return NextResponse.json({ workspace: null });
    }
    return NextResponse.json({ error: session.error }, { status: session.status });
  }

  return NextResponse.json({
    userId: session.context.userId,
    workspace: {
      id: session.context.workspaceId,
      role: session.context.role
    }
  });
}
