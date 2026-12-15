"use client";

// Upload in three steps: ask the server for a one-time address, send the file
// straight to storage, then ask the server to check and register it.
export type MediaItem = {
  id: string; path: string; originalName: string | null; fileType: string; width: number; height: number; sizeBytes: number;
  renditions: number[]; altText: string; caption: string; uploadedBy: string | null; createdAt: string; url: string; thumbUrl: string; srcset: string;
};

export const ACCEPT = "image/jpeg,image/png,image/webp";
export const MAX_BYTES = 10 * 1024 * 1024;

export async function uploadImage(file: File, alt = ""): Promise<{ ok: true; media: MediaItem } | { ok: false; error: string }> {
  if (!ACCEPT.split(",").includes(file.type)) return { ok: false, error: "wrong_type" };
  if (file.size > MAX_BYTES) return { ok: false, error: "too_large" };
  const post = (path: string, body: unknown) =>
    fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }));
  const signed = await post("/api/journal/media/sign-upload", { mime: file.type, size: file.size });
  if (!signed.ok) return { ok: false, error: signed.data.error ?? "sign_failed" };
  const put = await fetch(signed.data.signedUrl, { method: "PUT", headers: { "content-type": file.type }, body: file }).catch(() => null);
  if (!put?.ok) return { ok: false, error: "upload_failed" };
  const done = await post("/api/journal/media/finalize", { path: signed.data.path, originalName: file.name.slice(0, 255), alt });
  if (!done.ok) return { ok: false, error: done.data.error ?? "finalize_failed" };
  return { ok: true, media: done.data.media };
}

export const UPLOAD_ERRORS: Record<string, { km: string; en: string }> = {
  wrong_type: { km: "ទទួលយកតែ JPEG, PNG ឬ WebP ប៉ុណ្ណោះ។", en: "Only JPEG, PNG or WebP images." },
  too_large: { km: "រូបភាពធំជាង ១០ MB។", en: "The image is larger than 10 MB." },
  too_many_pixels: { km: "រូបភាពមានទំហំធំពេក។", en: "The image has too many pixels." },
  not_an_image: { km: "ឯកសារនេះមិនមែនជារូបភាពពិតប្រាកដទេ។", en: "This file is not a real image." },
  upload_failed: { km: "ការផ្ទុកឡើងបរាជ័យ។", en: "The upload failed." }
};
