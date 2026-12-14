// One wrapper for every dashboard route, in the main site's pattern:
// session and role, rate limit, Zod body, then the handler; errors become clear answers.
import { NextResponse } from "next/server";
import type { z } from "zod";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { errorFor } from "@/lib/journal/article-save";
import { requireJournalRole, type JournalSession } from "@/lib/journal/session";
import type { JournalRole } from "@/lib/journal/workflow";

export function staffRoute<S extends z.ZodTypeAny>(
  roles: JournalRole[],
  schema: S,
  handler: (body: z.infer<S>, session: JournalSession) => Promise<Response | Record<string, unknown>>
) {
  return async (req: Request): Promise<Response> => {
    // JSON only: a cross-site HTML form cannot send this content type.
    if (!(req.headers.get("content-type") ?? "").includes("application/json")) {
      return NextResponse.json({ error: "json_required" }, { status: 415 });
    }
    const guard = await requireJournalRole(...roles);
    if (!guard.ok) return guard.response;
    if (!checkRateLimit(guard.session.userId, { name: "journal:dashboard", limit: 120, windowMs: 60_000 }).ok) {
      return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    }
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "invalid_body", issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });
    }
    try {
      const out = await handler(parsed.data, guard.session);
      return out instanceof Response ? out : NextResponse.json(out);
    } catch (e) {
      const answer = errorFor(e);
      if (answer.status === 500) console.error("[journal]", e);
      return NextResponse.json(answer.body, { status: answer.status });
    }
  };
}

/** Throw a Supabase error with its message so errorFor can read the code. */
export function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}
