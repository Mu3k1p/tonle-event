// Supabase Storage adapter for lib/journal/media.ts, plus usage lookups. Server only.
import { supabaseService } from "@/lib/supabase/server";
import { journalDb } from "@/lib/journal/db";
import { BUCKET, STAGING_BUCKET, publicUrl, renditionPath, srcsetFor, type MediaStore, type MediaUsage } from "@/lib/journal/media";

export function supabaseMediaStore(): MediaStore {
  const bucket = () => supabaseService().storage.from(BUCKET);
  const staging = () => supabaseService().storage.from(STAGING_BUCKET);
  return {
    async removeStaged(paths) {
      if (paths.length) await staging().remove(paths);
    },
    async downloadStaged(path) {
      const { data, error } = await staging().download(path);
      if (error || !data) return null;
      return Buffer.from(await data.arrayBuffer());
    },
    async upload(path, bytes, contentType) {
      const { error } = await bucket().upload(path, bytes, { contentType, upsert: true, cacheControl: "31536000" });
      if (error) throw new Error(`storage_upload_failed: ${error.message}`);
    },
    async remove(paths) {
      if (paths.length) await bucket().remove(paths);
    }
  };
}

export async function signUpload(path: string): Promise<{ path: string; token: string; signedUrl: string }> {
  // Raw uploads go to the private staging bucket; only finalize writes to the public one.
  const { data, error } = await supabaseService().storage.from(STAGING_BUCKET).createSignedUploadUrl(path);
  if (error || !data) throw new Error(`sign_failed: ${error?.message ?? "no data"}`);
  return { path: data.path, token: data.token, signedUrl: data.signedUrl };
}

/** Everything in the workspace that points at an image: covers, social images, galleries, body images, categories, authors, settings. */
export async function whereUsed(workspaceId: string, mediaId: string): Promise<MediaUsage[]> {
  const db = journalDb();
  const [covers, inBody, gallery, categories, authors, settings] = await Promise.all([
    db.from("articles").select("id, title, status").eq("workspace_id", workspaceId).or(`cover_id.eq.${mediaId},social_image_id.eq.${mediaId}`),
    db.from("articles").select("id, title, status").eq("workspace_id", workspaceId)
      .contains("content", { blocks: [{ type: "image", data: { media_id: mediaId } }] }),
    db.from("gallery_items").select("article:articles(id, title, status)").eq("workspace_id", workspaceId).eq("media_id", mediaId),
    db.from("categories").select("id, name").eq("workspace_id", workspaceId).eq("cover_id", mediaId),
    db.from("authors").select("id, name").eq("workspace_id", workspaceId).eq("profile_image_id", mediaId),
    db.from("settings").select("workspace_id").eq("workspace_id", workspaceId).or(`logo_id.eq.${mediaId},default_social_image_id.eq.${mediaId}`)
  ]);
  for (const r of [covers, inBody, gallery, categories, authors, settings]) {
    if (r.error) throw new Error(`where_used_failed: ${r.error.message}`);
  }
  const seen = new Set<string>();
  const out: MediaUsage[] = [];
  const addArticle = (a: { id: string; title: string; status: string } | null) => {
    if (a && !seen.has(a.id)) { seen.add(a.id); out.push({ kind: "article", id: a.id, label: a.title, status: a.status }); }
  };
  (covers.data ?? []).forEach(addArticle);
  (inBody.data ?? []).forEach(addArticle);
  for (const g of (gallery.data ?? []) as unknown as { article: { id: string; title: string; status: string } | null }[]) addArticle(g.article);
  for (const c of categories.data ?? []) out.push({ kind: "category", id: c.id, label: c.name });
  for (const a of authors.data ?? []) out.push({ kind: "author", id: a.id, label: a.name });
  if ((settings.data ?? []).length) out.push({ kind: "settings", id: workspaceId, label: "Publication settings" });
  return out;
}

export type MediaRow = {
  id: string; path: string; original_name: string | null; file_type: string; width: number; height: number;
  size_bytes: number; renditions: number[]; alt_text: string; caption: string; uploaded_by: string | null; created_at: string;
};

export const MEDIA_COLUMNS = "id, path, original_name, file_type, width, height, size_bytes, renditions, alt_text, caption, uploaded_by, created_at";

/** Shape sent to the dashboard: database row plus ready-to-use URLs. */
export function serializeMedia(row: MediaRow) {
  return {
    id: row.id, path: row.path, originalName: row.original_name, fileType: row.file_type,
    width: row.width, height: row.height, sizeBytes: row.size_bytes, renditions: row.renditions,
    altText: row.alt_text, caption: row.caption, uploadedBy: row.uploaded_by, createdAt: row.created_at,
    url: publicUrl(row.path),
    thumbUrl: publicUrl(row.renditions.length ? renditionPath(row.path, row.renditions[0]) : row.path),
    srcset: srcsetFor(row.path, row.renditions, row.width)
  };
}
