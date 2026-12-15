// Works through a campaign's deliveries in claimed batches. Safe to run from the
// "send now" button and the cron route at the same time: each delivery is claimed once.
import { journalDb } from "@/lib/journal/db";
import { sendEmail } from "@/lib/journal/email";
import { publicUrl, renditionPath } from "@/lib/journal/media";
import { campaignEmail, clickUrl, type CampaignArticle } from "@/lib/journal/newsletter";
import { renderBlocks } from "@/lib/journal/render";
import { check } from "@/lib/journal/route";
import { siteUrl } from "@/lib/journal/seo";

type Campaign = { id: string; workspace_id: string; subject: string; preheader: string; body: { intro?: unknown; articleIds?: string[]; lang?: "km" | "en" } };

export async function campaignArticles(ws: string, ids: string[]): Promise<CampaignArticle[]> {
  if (!ids.length) return [];
  const rows = check(await journalDb().from("articles")
    .select("id, slug, title, excerpt, status, published_at, category:categories(name), cover:media!articles_cover_id_fkey(path, renditions)")
    .eq("workspace_id", ws).in("id", ids)) as unknown as { id: string; slug: string; title: string; excerpt: string; status: string; published_at: string | null;
      category: { name: string } | null; cover: { path: string; renditions: number[] } | null }[];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const now = Date.now();
  return ids.flatMap((id) => {
    const r = byId.get(id);
    // Only stories readers can open.
    if (!r || !["published", "scheduled"].includes(r.status) || !r.published_at || new Date(r.published_at).getTime() > now) return [];
    const w = r.cover?.renditions.find((x) => x >= 960) ?? r.cover?.renditions.at(-1);
    return [{
      title: r.title, excerpt: r.excerpt, pillar: r.category?.name ?? "", url: `${siteUrl()}/journal/article/${r.slug}`,
      image: r.cover ? publicUrl(w ? renditionPath(r.cover.path, w) : r.cover.path) : null
    }];
  });
}

export function buildCampaignEmail(c: Campaign, articles: CampaignArticle[], deliveryToken: string) {
  const site = siteUrl();
  const secret = process.env.JOURNAL_SESSION_SECRET ?? "";
  const unsubscribeUrl = `${site}/journal/newsletter/unsubscribe?token=${deliveryToken}`;
  const email = campaignEmail({
    lang: c.body.lang ?? "km", subject: c.subject, preheader: c.preheader,
    introHtml: renderBlocks(c.body.intro ?? {}).html, articles,
    link: (u) => clickUrl(site, deliveryToken, u, secret), unsubscribeUrl, siteUrl: site
  });
  return {
    ...email,
    headers: {
      "List-Unsubscribe": `<${site}/api/journal/newsletter/unsubscribe?token=${deliveryToken}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
    }
  };
}

/** Sends what fits in this run. Stops after `budget` emails or `seconds`, whichever comes first;
 *  the rest is picked up by the next run (claims expire after 10 minutes). */
export async function processCampaign(id: string, budget = 100, seconds = 40): Promise<{ sent: number; failed: number; done: boolean }> {
  const stopAt = Date.now() + seconds * 1000;
  const db = journalDb();
  const c = check(await db.from("campaigns").select("id, workspace_id, subject, preheader, body, status").eq("id", id).single()) as Campaign & { status: string };
  if (c.status === "scheduled") check(await db.rpc("start_campaign", { p_campaign: id }));
  else if (c.status !== "sending") return { sent: 0, failed: 0, done: c.status === "sent" };
  const articles = await campaignArticles(c.workspace_id, c.body.articleIds ?? []);
  let sent = 0, failed = 0;
  while (sent + failed < budget && Date.now() < stopAt) {
    const batch = check(await db.rpc("claim_deliveries", { p_campaign: id, p_limit: Math.min(25, budget - sent - failed) })) as
      { delivery_id: string; delivery_token: string; email: string }[];
    if (!batch.length) break;
    await Promise.all(batch.map(async (d) => {
      try {
        const m = buildCampaignEmail(c, articles, d.delivery_token);
        await sendEmail({ to: d.email, subject: c.subject, html: m.html, text: m.text, headers: m.headers });
        // Only now does it count as sent.
        check(await db.rpc("mark_sent", { p_delivery: d.delivery_id }));
        sent++;
      } catch (e) {
        failed++;
        await db.from("deliveries").update({ error: String((e as Error).message ?? e).slice(0, 300) }).eq("id", d.delivery_id);
      }
    }));
  }
  const done = check(await db.rpc("finish_campaign", { p_campaign: id })) as boolean;
  return { sent, failed, done };
}
