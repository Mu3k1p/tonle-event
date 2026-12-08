import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional()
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
  const { data, error } = await supabase
    .from("booths")
    .select(
      "id, name, sponsor_name, description, location, logo_url, website_url, order_index"
    )
    .eq("workspace_id", session.context.workspaceId)
    .order("order_index", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) {
    return NextResponse.json(
      { error: "lookup_failed", detail: error.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ booths: data ?? [] });
}
