import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { resolveSession, roleAllowed } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({
  initData: z.string().min(1),
  workspaceId: z.string().uuid().optional()
});

// Branded sponsor view: the signed-in sponsor's own logo/name/tier,
// their linked booth, and workspace-wide totals. Never exposes other
// sponsors' booths or codes.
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
  if (!roleAllowed(session.context.role, ["sponsor"])) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const { userId, workspaceId } = session.context;

  const { data: membership } = await supabase
    .from("memberships")
    .select("sponsor_id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (!membership?.sponsor_id) {
    // Legacy sponsor with no sponsor record linked. Return a thin payload
    // so the UI can still greet them.
    return NextResponse.json({ sponsor: null, booth: null, totals: null });
  }

  const [sponsorRes, checkInsRes, feedbackRes] = await Promise.all([
    supabase
      .from("sponsors")
      .select("id, name, logo_url, tier_label, booth_id")
      .eq("id", membership.sponsor_id)
      .maybeSingle(),
    supabase
      .from("check_ins")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId),
    supabase
      .from("feedback")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
  ]);

  const sponsor = sponsorRes.data ?? null;
  let booth: {
    id: string;
    name: string;
    sponsor_name: string | null;
    description: string | null;
    location: string | null;
    logo_url: string | null;
    website_url: string | null;
  } | null = null;
  if (sponsor?.booth_id) {
    const { data: b } = await supabase
      .from("booths")
      .select("id, name, sponsor_name, description, location, logo_url, website_url")
      .eq("id", sponsor.booth_id)
      .maybeSingle();
    booth = b ?? null;
  }

  return NextResponse.json({
    sponsor,
    booth,
    totals: {
      checkIns: checkInsRes.count ?? 0,
      feedback: feedbackRes.count ?? 0
    }
  });
}
