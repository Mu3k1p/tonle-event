import { getArchive, getCategories } from "@/lib/journal/public";
import { articleUrl, siteUrl } from "@/lib/journal/seo";

export const dynamic = "force-dynamic";

// Journal sitemap. The main site can list this file in its robots.txt or sitemap index.
export async function GET() {
  const [articles, categories] = await Promise.all([getArchive(), getCategories()]);
  const base = siteUrl();
  const urls = [
    { loc: `${base}/journal`, lastmod: articles[0]?.publishedAt },
    { loc: `${base}/journal/latest` },
    { loc: `${base}/journal/about` },
    ...categories.map((c) => ({ loc: `${base}/journal/category/${c.slug}` })),
    ...articles.filter((a) => a.allowIndexing).map((a) => ({ loc: articleUrl(a.slug), lastmod: a.publishedAt }))
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `<url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ""}</url>`).join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
