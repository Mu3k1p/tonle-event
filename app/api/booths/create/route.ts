import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(80),
  sponsorName: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).optional(),
  location: z.string().trim().max(200).optional(),
  logoUrl: z.string().trim().url().max(500).optional(),
  websiteUrl: z.string().trim().url().max(500).optional()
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
  if (!roleAllowed(session.context.role, ["owner", "organizer"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const { data: last } = await supabase
    .from("booths")
    .select("order_index")
    .eq("workspace_id", session.context.workspaceId)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();
  const order = (last?.order_index ?? -1) + 1;

  const { data: booth, error } = await supabase
    .from("booths")
    .insert({
      workspace_id: session.context.workspaceId,
      name: parsed.data.name,
      sponsor_name: parsed.data.sponsorName ?? null,
      description: parsed.data.description ?? null,
      location: parsed.data.location ?? null,
      logo_url: parsed.data.logoUrl ?? null,
      website_url: parsed.data.websiteUrl ?? null,
      order_index: order
    })
    .select(
      "id, name, sponsor_name, description, location, logo_url, website_url, order_index"
    )
    .single();
  if (error || !booth) {
    return NextResponse.json(
      { error: "create_failed", detail: error?.message },
      { status: 500 }
    );
  }
  return NextResponse.json({ booth });
}
