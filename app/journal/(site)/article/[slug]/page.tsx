import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ShareLinks } from "@/components/journal/article/ShareLinks";
import { ViewBeacon } from "@/components/journal/article/ViewBeacon";
import { ClosingColumns } from "@/components/journal/home/ClosingColumns";
import { Photo } from "@/components/journal/home/Photo";
import { SectionHead } from "@/components/journal/home/SectionHead";
import { pillarName, titleFont } from "@/components/journal/home/pillar";
import { StoryGrid } from "@/components/journal/list/StoryGrid";
import { formatDate, localDigits } from "@/lib/journal/format";
import { getJournalLang, jt } from "@/lib/journal/i18n";
import { getArticle, getBodyMedia, getRelated, getSettings, resolveOldSlug } from "@/lib/journal/public";
import { renderBlocks } from "@/lib/journal/render";
import { articleJsonLd, articleUrl, jsonLd } from "@/lib/journal/seo";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const article = await getArticle(slug);
  if (article) return article;
  const moved = await resolveOldSlug(slug);
  if (moved) permanentRedirect(`/journal/article/${moved}`);
  notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await getArticle((await params).slug);
  if (!article) return { title: "Not found", robots: { index: false } };
  const title = article.seoTitle || article.title;
  const description = article.seoDescription || article.excerpt;
  const url = article.canonicalUrl || articleUrl(article.slug);
  return {
    title, description,
    alternates: { canonical: url },
    robots: article.allowIndexing ? undefined : { index: false, follow: true },
    openGraph: {
      type: "article", title, description, url, siteName: "TONLE JOURNAL",
      publishedTime: article.publishedAt, modifiedTime: article.updatedAt,
      images: article.socialImage ? [{ url: article.socialImage }] : undefined
    },
    twitter: { card: "summary_large_image", title, description, images: article.socialImage ? [article.socialImage] : undefined }
  };
}

export default async function ArticlePage({ params }: Props) {
  const lang = await getJournalLang();
  const article = await load((await params).slug);
  const [media, related, settings] = await Promise.all([getBodyMedia(article.content), getRelated(article, 4), getSettings()]);
  const body = renderBlocks(article.content, (id) => {
    const m = media.get(id);
    return m ? { width: m.width, height: m.height, altText: m.alt, src: m.src, srcset: m.srcset } : undefined;
  });
  const minutes = localDigits(jt(lang, "home.minRead", { n: article.readingMinutes }), lang);
  const url = articleUrl(article.slug);

  const details = !article.project ? [] : ([
    article.project.clientApproved && article.project.client ? [jt(lang, "article.client"), article.project.client] : null,
    article.project.industry ? [jt(lang, "article.industry"), article.project.industry] : null,
    article.project.year ? [jt(lang, "article.year"), localDigits(String(article.project.year), lang)] : null,
    article.project.deliverables.length ? [jt(lang, "article.deliverables"), article.project.deliverables.join(", ")] : null
  ] as (string[] | null)[]).filter((x): x is string[] => Boolean(x));
  const aside = details.length > 0 || body.toc.length > 1;

  return (
    <>
      <div aria-hidden className="jn-progress fixed inset-x-0 top-0 z-40 h-[3px] bg-bronze" />
      <article>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleJsonLd(article)) }} />
        <ViewBeacon articleId={article.id} />

        <header className="max-w-[1000px]">
          {article.category && (
            <Link href={`/journal/category/${article.category.slug}`} className="inline-flex min-h-[40px] items-center text-[15px] text-[#7A5226]"><span className="jn-underline">{pillarName(lang, article.category)}</span></Link>
          )}
          <h1 lang={article.language} className={`${titleFont(article.language)} mt-1 text-balance text-[2.4rem] leading-[1.04] text-obsidian sm:text-6xl lg:text-[4.5rem]`}>{article.title}</h1>
          {article.excerpt && <p lang={article.language} className="mt-5 max-w-[58ch] text-lg leading-relaxed text-obsidian/85 sm:text-xl">{article.excerpt}</p>}
        </header>
        <p className="mt-7 flex flex-wrap gap-x-6 gap-y-1 border-y border-obsidian py-3 text-sm text-obsidian/85">
          {article.author && <span>{jt(lang, "home.by", { name: article.author.name })}</span>}
          <time dateTime={article.publishedAt}>{formatDate(article.publishedAt, lang)}</time>
          <span>{minutes}</span>
        </p>
        {article.cover && (
          <figure className="mt-6">
            <Photo img={article.cover} ratio="aspect-[3/2] lg:aspect-[21/10]" sizes="(min-width: 1400px) 1272px, 100vw" eager wipe />
            {article.coverCaption && <figcaption className="mt-2 text-[13px] text-obsidian/75">{article.coverCaption}</figcaption>}
          </figure>
        )}

        <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-[1fr_3fr] lg:gap-8">
          <aside className={aside ? "flex flex-col gap-8 lg:sticky lg:top-20 lg:self-start" : "hidden lg:block"}>
            {details.length > 0 && (
              <section aria-label={jt(lang, "article.project")}>
                <dl className="border-t border-obsidian">
                  {details.map(([k, v]) => (
                    <div key={k} className="border-b border-obsidian/20 py-2.5">
                      <dt className="text-[13px] text-obsidian/75">{k}</dt>
                      <dd className="text-[15px] text-obsidian">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {body.toc.length > 1 && (
              <nav aria-label={jt(lang, "article.contents")}>
                <p className="border-t border-obsidian pt-2.5 text-[13px] text-obsidian/75">{jt(lang, "article.contents")}</p>
                <ol lang={article.language} className="mt-1">
                  {body.toc.map((t) => (
                    <li key={t.anchor} className={t.level === 3 ? "pl-4" : ""}>
                      <a href={`#${t.anchor}`} className="flex min-h-[36px] items-center text-[15px] leading-snug text-obsidian"><span className="jn-underline">{t.text}</span></a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}
          </aside>

          <div className="flex min-w-0 flex-col gap-12">
            <div lang={article.language} className="journal-prose max-w-[68ch]" dangerouslySetInnerHTML={{ __html: body.html }} />

            {article.gallery.length > 0 && (
              <section aria-labelledby="journal-gallery">
                <SectionHead id="journal-gallery" title={jt(lang, "article.gallery")} lang={lang} />
                <div className="grid gap-5 sm:grid-cols-2">
                  {article.gallery.map((g, i) => (
                    <figure key={i} className="jn-scroll">
                      <Photo img={g.img} ratio="aspect-[4/3]" sizes="(min-width: 640px) 35vw, 100vw" />
                      {g.caption && <figcaption className="mt-2 text-[13px] text-obsidian/75">{g.caption}</figcaption>}
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {article.references.length > 0 && (
              <section aria-labelledby="journal-sources" className="max-w-[68ch]">
                <SectionHead id="journal-sources" title={jt(lang, "article.sources")} lang={lang} />
                <p className="-mt-3 text-[13px] text-obsidian/75">{jt(lang, "article.sourcesNote")}</p>
                <ol className="mt-4 flex list-decimal flex-col gap-3 pl-5 text-[15px] text-obsidian/85">
                  {article.references.map((r, i) => {
                    const by = [r.original_author, r.publisher, r.published_date ? formatDate(r.published_date, lang) : ""].filter(Boolean).join(", ");
                    return (
                      <li key={i}>
                        {r.source_url ? <a href={r.source_url} rel="noopener noreferrer nofollow" target="_blank" className="text-british underline decoration-bronze underline-offset-4">{r.title}</a> : <span>{r.title}</span>}
                        {by && <span>. {by}</span>}
                        {r.accessed_date && <span className="text-obsidian/75"> ({jt(lang, "article.accessed", { date: formatDate(r.accessed_date, lang) })})</span>}
                        {r.description && <p className="mt-0.5 text-sm text-obsidian/75">{r.description}</p>}
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            <div className="max-w-[68ch] border-t border-obsidian pt-3">
              {article.tags.length > 0 && (
                <p className="flex flex-wrap items-center gap-x-5">
                  <span className="text-[13px] text-obsidian/75">{jt(lang, "article.tags")}</span>
                  {article.tags.map((t) => <Link key={t.slug} href={`/journal/search?tag=${t.slug}`} className="flex min-h-[44px] items-center text-[15px] text-british"><span className="jn-underline">{t.name}</span></Link>)}
                </p>
              )}
              <ShareLinks url={url} title={article.title} labels={{ share: jt(lang, "article.share"), copy: jt(lang, "article.copy"), copied: jt(lang, "article.copied") }} />
            </div>

            {article.authorFull && (article.authorFull.biography || article.authorFull.position) && (
              <section aria-label={jt(lang, "article.aboutAuthor")} className="flex max-w-[68ch] gap-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {article.authorFull.avatar && <img src={article.authorFull.avatar} alt="" className="h-20 w-20 shrink-0 object-cover" />}
                <div>
                  <p className="text-lg text-obsidian">{article.authorFull.name}</p>
                  {article.authorFull.position && <p className="text-[15px] text-obsidian/75">{article.authorFull.position}</p>}
                  {article.authorFull.biography && <p className="mt-2 text-[15px] leading-relaxed text-obsidian/85">{article.authorFull.biography}</p>}
                </div>
              </section>
            )}
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="journal-related" className="mt-16 lg:mt-24">
          <SectionHead id="journal-related" title={jt(lang, "article.related")} lang={lang} />
          <StoryGrid cards={related} lang={lang} />
        </section>
      )}
      <div className="mt-16"><ClosingColumns lang={lang} brandHref={settings?.brand_site_url || "/"} newsletter={settings?.newsletter_enabled !== false} /></div>
    </>
  );
}
