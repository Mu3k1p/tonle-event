// Addresses, metadata and structured data for public pages.
import type { FullArticle } from "@/lib/journal/public";

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function articleUrl(slug: string): string {
  return `${siteUrl()}/journal/article/${slug}`;
}

/** JSON for a <script type="application/ld+json">, safe to place inside HTML. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

export function articleJsonLd(a: FullArticle) {
  return {
    "@context": "https://schema.org",
    "@type": a.articleType === "announcement" ? "NewsArticle" : "Article",
    headline: a.seoTitle || a.title,
    description: a.seoDescription || a.excerpt,
    image: a.socialImage ? [a.socialImage] : undefined,
    datePublished: a.publishedAt,
    dateModified: a.updatedAt,
    inLanguage: a.language === "km" ? "km" : "en",
    mainEntityOfPage: a.canonicalUrl || articleUrl(a.slug),
    author: a.authorFull ? { "@type": "Person", name: a.authorFull.name } : undefined,
    publisher: { "@type": "Organization", name: "TONLE" },
    articleSection: a.category?.name
  };
}
