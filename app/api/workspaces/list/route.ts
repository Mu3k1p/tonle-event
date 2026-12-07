import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseService } from "@/lib/supabase/server";
import { authenticate } from "@/lib/workspaces/session";

export const runtime = "nodejs";

const Body = z.object({ initData: z.string().default("") });

// Lists every active workspace the caller belongs to. Powers the Home
// workspace switcher.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const tgUser = await authenticate(parsed.data.initData);
  if (!tgUser) {
    return NextResponse.json({ error: "invalid_initData" }, { status: 401 });
  }

  const supabase = supabaseService();

  const { data: user } = await supabase
    .from("users")
    .select("id")
    .eq("telegram_id", tgUser.id)
    .maybeSingle();

  if (!user) {
    return NextResponse.json({ workspaces: [] });
  }

  const { data } = await supabase
    .from("memberships")
    .select("role, joined_at, workspace:workspaces(id, name, join_code, kind)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .order("joined_at", { ascending: false });

  const workspaces = (data ?? [])
    .map((m) => {
      const w = Array.isArray(m.workspace) ? m.workspace[0] : m.workspace;
      if (!w) return null;
      return {
        id: w.id,
        name: w.name,
        kind: w.kind,
        join_code: w.join_code,
        role: m.role
      };
    })
    .filter((w): w is NonNullable<typeof w> => w !== null);

  return NextResponse.json({ workspaces });
}
