import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ShareLinks } from "@/components/journal/article/ShareLinks";
import { ViewBeacon } from "@/components/journal/article/ViewBeacon";
import { Chip } from "@/components/journal/home/Chip";
import { CoverImage } from "@/components/journal/home/CoverImage";
import { NewsletterCard } from "@/components/journal/home/NewsletterCard";
import { StoryCard } from "@/components/journal/home/StoryCard";
import { titleFont } from "@/components/journal/home/pillar";
import { formatDate, localDigits, timeAgo } from "@/lib/journal/format";
import { getJournalLang, jt, type JournalLang } from "@/lib/journal/i18n";
import { getArticle, getBodyMedia, getRelated, resolveOldSlug, type Card } from "@/lib/journal/public";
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

function pillar(lang: JournalLang, c: Card) {
  const slug = c.category?.slug ?? "";
  const label = jt(lang, `pillars.${slug}`);
  return label === `pillars.${slug}` ? c.category?.name ?? "" : label;
}

export default async function ArticlePage({ params }: Props) {
  const lang = await getJournalLang();
  const article = await load((await params).slug);
  const [media, related] = await Promise.all([getBodyMedia(article.content), getRelated(article)]);
  const body = renderBlocks(article.content, (id) => {
    const m = media.get(id);
    return m ? { width: m.width, height: m.height, altText: m.alt, src: m.src, srcset: m.srcset } : undefined;
  });
  const minutes = localDigits(jt(lang, "home.minRead", { n: article.readingMinutes }), lang);
  const url = articleUrl(article.slug);

  return (
    <article className="flex flex-col gap-10 pb-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleJsonLd(article)) }} />
      <ViewBeacon articleId={article.id} />

      {/* Header over the cover, in the style of the homepage hero */}
      <header className="relative isolate overflow-hidden rounded-[1.5rem] bg-forest shadow-e3">
        <CoverImage img={article.cover} sizes="(min-width: 1152px) 1120px, 100vw" eager className="absolute inset-0 h-full w-full" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-forest via-forest/70 to-forest/10" />
        <div className="relative flex min-h-[420px] flex-col justify-end gap-4 p-6 sm:min-h-[500px] sm:p-10">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-ivory/70">
            <Link href="/journal" className="hover:text-ivory">{jt(lang, "article.back")}</Link>
            <span aria-hidden>/</span>
            {article.category && (
              <Link href={`/journal/category/${article.category.slug}`}><Chip slug={article.category.slug} label={pillar(lang, article)} /></Link>
            )}
          </nav>
          <h1 lang={article.language} className={`${titleFont(article.language)} max-w-3xl text-3xl font-extrabold leading-[1.1] text-ivory sm:text-5xl`}>{article.title}</h1>
          {article.excerpt && <p lang={article.language} className="max-w-2xl text-base text-ivory/80 sm:text-lg">{article.excerpt}</p>}
          <p className="text-sm text-ivory/70">
            {[article.author ? jt(lang, "home.by", { name: article.author.name }) : "", formatDate(article.publishedAt, lang), minutes].filter(Boolean).join(" · ")}
          </p>
        </div>
      </header>
      {article.coverCaption && <p className="-mt-7 px-2 text-xs text-obsidian/50">{article.coverCaption}</p>}

      <div className="grid gap-10 lg:grid-cols-[1fr_300px]">
        <div className="flex min-w-0 flex-col gap-10">
          {article.project && (
            <section aria-label={jt(lang, "article.project")} className="grid grid-cols-2 gap-4 rounded-[1.25rem] bg-white p-5 shadow-e1 ring-1 ring-stone/60 sm:grid-cols-4">
              {[
                article.project.clientApproved && article.project.client ? [jt(lang, "article.client"), article.project.client] : null,
                article.project.industry ? [jt(lang, "article.industry"), article.project.industry] : null,
                article.project.year ? [jt(lang, "article.year"), localDigits(String(article.project.year), lang)] : null,
                article.project.deliverables.length ? [jt(lang, "article.deliverables"), article.project.deliverables.join(", ")] : null
              ].filter((x): x is string[] => Boolean(x)).map(([k, v]) => (
                <div key={k}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-bronze">{k}</p>
                  <p className="mt-1 text-sm font-semibold text-obsidian">{v}</p>
                </div>
              ))}
            </section>
          )}

          <div lang={article.language} className="journal-prose max-w-[68ch]" dangerouslySetInnerHTML={{ __html: body.html }} />

          {article.gallery.length > 0 && (
            <section aria-labelledby="journal-gallery" className="flex flex-col gap-4">
              <h2 id="journal-gallery" className="text-xl font-extrabold text-obsidian">{jt(lang, "article.gallery")}</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {article.gallery.map((g, i) => (
                  <figure key={i} className="overflow-hidden rounded-[1rem] bg-white shadow-e1">
                    <CoverImage img={g.img} sizes="(min-width: 640px) 45vw, 100vw" className="aspect-[4/3] w-full" />
                    {g.caption && <figcaption className="p-3 text-xs text-obsidian/60">{g.caption}</figcaption>}
                  </figure>
                ))}
              </div>
            </section>
          )}

          {article.references.length > 0 && (
            <section aria-labelledby="journal-sources" className="rounded-[1.25rem] bg-white p-6 shadow-e1 ring-1 ring-stone/60">
              <h2 id="journal-sources" className="text-lg font-extrabold text-obsidian">{jt(lang, "article.sources")}</h2>
              <p className="mt-1 text-xs text-obsidian/60">{jt(lang, "article.sourcesNote")}</p>
              <ol className="mt-4 flex list-decimal flex-col gap-3 pl-5 text-sm text-obsidian/80">
                {article.references.map((r, i) => (
                  <li key={i}>
                    {r.source_url ? <a href={r.source_url} rel="noopener noreferrer nofollow" target="_blank" className="font-semibold text-forest underline decoration-bronze underline-offset-2">{r.title}</a>
                      : <span className="font-semibold">{r.title}</span>}
                    {[r.original_author, r.publisher, r.published_date ? formatDate(r.published_date, lang) : ""].filter(Boolean).length > 0 &&
                      <span>. {[r.original_author, r.publisher, r.published_date ? formatDate(r.published_date, lang) : ""].filter(Boolean).join(", ")}</span>}
                    {r.accessed_date && <span className="text-obsidian/50"> ({jt(lang, "article.accessed", { date: formatDate(r.accessed_date, lang) })})</span>}
                    {r.description && <p className="mt-0.5 text-xs text-obsidian/60">{r.description}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          <div className="flex flex-col gap-5 border-t border-stone pt-6">
            {article.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-obsidian/50">{jt(lang, "article.tags")}</span>
                {article.tags.map((t) => (
                  <Link key={t.slug} href={`/journal/search?tag=${t.slug}`} className="rounded-pill border border-stone bg-white px-3 py-1 text-xs text-obsidian/80 hover:border-forest/40">#{t.name}</Link>
                ))}
              </div>
            )}
            <ShareLinks url={url} title={article.title} labels={{ share: jt(lang, "article.share"), copy: jt(lang, "article.copy"), copied: jt(lang, "article.copied") }} />
          </div>

          {article.authorFull && (article.authorFull.biography || article.authorFull.position) && (
            <section aria-label={jt(lang, "article.aboutAuthor")} className="flex gap-4 rounded-[1.25rem] bg-white p-5 shadow-e1 ring-1 ring-stone/60">
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-forest text-lg font-extrabold text-ivory">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {article.authorFull.avatar ? <img src={article.authorFull.avatar} alt="" className="h-full w-full object-cover" /> : article.authorFull.name.slice(0, 1)}
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-bronze">{jt(lang, "article.aboutAuthor")}</p>
                <p className="mt-1 font-bold text-obsidian">{article.authorFull.name}{article.authorFull.position && <span className="font-normal text-obsidian/60"> · {article.authorFull.position}</span>}</p>
                {article.authorFull.biography && <p className="mt-1 text-sm text-obsidian/70">{article.authorFull.biography}</p>}
              </div>
            </section>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          {body.toc.length > 1 && (
            <nav aria-label={jt(lang, "article.contents")} className="rounded-[1.25rem] bg-white p-5 shadow-e1 ring-1 ring-stone/60">
              <p className="text-sm font-extrabold text-obsidian">{jt(lang, "article.contents")}</p>
              <ol className="mt-3 flex flex-col gap-2 text-sm">
                {body.toc.map((t) => (
                  <li key={t.anchor} className={t.level === 3 ? "pl-3" : ""}>
                    <a href={`#${t.anchor}`} className="text-obsidian/70 hover:text-forest">{t.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <NewsletterCard lang={lang} labels={{
            title: jt(lang, "home.newsletterTitle"), lead: jt(lang, "home.newsletterLead"), emailLabel: jt(lang, "home.emailLabel"),
            placeholder: jt(lang, "home.emailPlaceholder"), subscribe: jt(lang, "home.subscribe"),
            thanks: jt(lang, "home.newsletterThanks"), failed: jt(lang, "home.newsletterFailed")
          }} />
        </aside>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="journal-related" className="flex flex-col gap-5 border-t border-stone pt-10">
          <h2 id="journal-related" className="text-2xl font-extrabold text-obsidian">{jt(lang, "article.related")}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((c) => (
              <StoryCard key={c.id} card={c} pillarLabel={pillar(lang, c)} flag={null}
                meta={`${timeAgo(c.publishedAt, lang)} · ${localDigits(jt(lang, "home.minRead", { n: c.readingMinutes }), lang)}`} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
