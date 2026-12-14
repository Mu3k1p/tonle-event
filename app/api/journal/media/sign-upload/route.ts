import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { MAX_BYTES, newUploadPath, UPLOAD_MIMES } from "@/lib/journal/media";
import { signUpload } from "@/lib/journal/media-store";
import { requireJournalRole } from "@/lib/journal/session";

export const runtime = "nodejs";

const Body = z.object({
  mime: z.enum(UPLOAD_MIMES as [string, ...string[]]),
  size: z.number().int().positive().max(MAX_BYTES)
});

export async function POST(req: Request) {
  const guard = await requireJournalRole("editor", "author");
  if (!guard.ok) return guard.response;
  if (!checkRateLimit(guard.session.userId, { name: "journal:upload", limit: 60, windowMs: 60_000 }).ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  const signed = await signUpload(newUploadPath(parsed.data.mime));
  return NextResponse.json(signed);
}
