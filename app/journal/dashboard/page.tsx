import { Overview } from "@/components/journal/dashboard/Overview";
import { listArticles, statusCounts } from "@/lib/journal/dashboard-db";
import { journalDb } from "@/lib/journal/db";
import { requirePageRole } from "@/lib/journal/page-guard";

export const dynamic = "force-dynamic";

export default async function DashboardHome() {
  const session = await requirePageRole();
  const canWrite = session.role !== "analyst";
  const db = journalDb();
  const [counts, recent, stats, trending] = await Promise.all([
    canWrite ? statusCounts(session) : Promise.resolve({} as Record<string, number>),
    canWrite ? listArticles(session, { page: 1 }).then((r) => r.items.slice(0, 6)) : Promise.resolve([]),
    db.rpc("public_stats", { p_workspace: session.workspaceId }),
    db.rpc("trending", { p_workspace: session.workspaceId, p_days: 30, p_limit: 5 })
  ]);
  const top = (trending.data ?? []) as { article_id: string; views: number }[];
  const titles = top.length
    ? ((await db.from("articles").select("id, title").in("id", top.map((t) => t.article_id))).data ?? []) as { id: string; title: string }[]
    : [];
  const byId = new Map(titles.map((t) => [t.id, t.title]));
  const s = (stats.data ?? [])[0] as { published: number; reads_30d: number } | undefined;
  return (
    <Overview
      role={session.role}
      counts={counts}
      recent={recent}
      published={Number(s?.published ?? 0)}
      reads30d={Number(s?.reads_30d ?? 0)}
      top={top.map((t) => ({ id: t.article_id, title: byId.get(t.article_id) ?? "", views: Number(t.views) }))}
    />
  );
}
