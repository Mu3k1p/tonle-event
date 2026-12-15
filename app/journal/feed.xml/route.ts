import { getLatest, getSettings } from "@/lib/journal/public";
import { articleUrl, siteUrl } from "@/lib/journal/seo";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  const [items, settings] = await Promise.all([getLatest({ limit: 30 }), getSettings()]);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>TONLE JOURNAL</title>
<link>${siteUrl()}/journal</link>
<atom:link href="${siteUrl()}/journal/feed.xml" rel="self" type="application/rss+xml"/>
<description>${esc(settings?.publication_description || "Ideas, perspectives and creative work from TONLE.")}</description>
${items.map((a) => `<item>
<title>${esc(a.title)}</title>
<link>${articleUrl(a.slug)}</link>
<guid isPermaLink="true">${articleUrl(a.slug)}</guid>
<pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
${a.category ? `<category>${esc(a.category.name)}</category>` : ""}
<description>${esc(a.excerpt)}</description>
</item>`).join("\n")}
</channel>
</rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}
