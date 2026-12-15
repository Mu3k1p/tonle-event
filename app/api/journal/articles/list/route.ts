import { z } from "zod";
import { listArticles, statusCounts } from "@/lib/journal/dashboard-db";
import { staffRoute } from "@/lib/journal/route";
import { STATUSES } from "@/lib/journal/schemas";

export const runtime = "nodejs";

const Body = z.object({
  status: z.enum(STATUSES).optional(),
  category: z.string().uuid().optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.string().max(20).optional(),
  page: z.number().int().min(1).max(1000).default(1),
  mine: z.boolean().default(false)
});

export const POST = staffRoute(["editor", "author"], Body, async (f, session) => ({
  ...(await listArticles(session, f)),
  counts: await statusCounts(session)
}));
