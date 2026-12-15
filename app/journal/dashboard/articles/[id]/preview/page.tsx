import { notFound } from "next/navigation";
import { getEditable } from "@/lib/journal/dashboard-db";
import { journalDb } from "@/lib/journal/db";
import { MEDIA_COLUMNS, serializeMedia, type MediaRow } from "@/lib/journal/media-store";
import { renderBlocks } from "@/lib/journal/render";
import { requirePageRole } from "@/lib/journal/page-guard";
import { JournalForbidden } from "@/lib/journal/workflow";

export const dynamic = "force-dynamic";
export const metadata = { title: "Preview", robots: { index: false, follow: false } };

// Staff-only preview of a saved article, drafts included, with the public reading styles.
export default async function Preview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requirePageRole("editor", "author");
  const data = await getEditable(session, id).catch((e) => { if (e instanceof JournalForbidden) return null; throw e; });
  if (!data) notFound();
  const a = data.article;
  const blocks = ((a.content as { blocks?: { type: string; data?: { media_id?: string } }[] })?.blocks ?? []);
  const ids = blocks.filter((b) => b.type === "image" && b.data?.media_id).map((b) => b.data!.media_id!);
  const rows = ids.length ? ((await journalDb().from("media").select(MEDIA_COLUMNS).in("id", ids)).data ?? []) as MediaRow[] : [];
  const media = new Map(rows.map((m) => [m.id, serializeMedia(m)]));
  const body = renderBlocks(a.content, (mid) => {
    const m = media.get(mid);
    return m ? { width: m.width, height: m.height, altText: m.altText, src: m.url, srcset: m.srcset } : undefined;
  });
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-6">
      <p className="rounded-xl bg-warning-soft px-4 py-2 text-xs font-semibold text-warning">PREVIEW · {a.status}</p>
      {data.media.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.media.cover.url} alt={a.coverAlt} className="aspect-[16/9] w-full rounded-2xl object-cover" />
      )}
      <h1 lang={a.language} className={`${a.language === "km" ? "font-khmer" : "font-latin"} text-4xl font-extrabold leading-tight text-obsidian`}>{a.title}</h1>
      {a.excerpt && <p lang={a.language} className="text-lg text-obsidian/70">{a.excerpt}</p>}
      <div lang={a.language} className="journal-prose rounded-2xl bg-white p-6 shadow-e1 sm:p-10" dangerouslySetInnerHTML={{ __html: body.html }} />
    </article>
  );
}
