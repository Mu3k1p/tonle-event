import { z } from "zod";
import { journalDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";

export const runtime = "nodejs";

export const POST = staffRoute(["editor", "analyst"], z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90), z.literal(365)]).default(30) }), async ({ days }, s) =>
  ({ report: check(await journalDb().rpc("analytics", { p_workspace: s.workspaceId, p_days: days })) }));
