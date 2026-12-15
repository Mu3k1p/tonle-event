// Media pipeline. Browsers upload straight to Supabase Storage with a one-time
// signed URL; finalize then re-checks the bytes here, because nothing about an
// upload can be trusted until sharp has decoded it.
import { randomBytes } from "node:crypto";
import sharp from "sharp";

export const BUCKET = "journal-media";
/** Private bucket for raw uploads. Nothing there is ever served; finalize copies a cleaned version to BUCKET. */
export const STAGING_BUCKET = "journal-staging";
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_PIXELS = 40_000_000;
export const RENDITION_WIDTHS = [480, 960, 1600] as const;

const EXT_BY_MIME = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
const FORMAT_BY_EXT = { jpg: "jpeg", png: "png", webp: "webp" } as const;
const PATH_RE = /^uploads\/(\d{4})\/(\d{2})\/([a-f0-9]{32})\.(jpg|png|webp)$/;

export type UploadMime = keyof typeof EXT_BY_MIME;
export const UPLOAD_MIMES = Object.keys(EXT_BY_MIME) as UploadMime[];

export interface MediaStore {
  /** Read a raw upload from the private staging bucket. */
  downloadStaged(path: string): Promise<Buffer | null>;
  /** Delete raw uploads from the staging bucket. */
  removeStaged(paths: string[]): Promise<void>;
  /** Write to the public bucket. */
  upload(path: string, bytes: Buffer, contentType: string): Promise<void>;
  /** Delete from the public bucket. */
  remove(paths: string[]): Promise<void>;
}

export type UploadInfo = {
  fileType: "JPEG" | "PNG" | "WEBP";
  width: number;
  height: number;
  sizeBytes: number;
  renditions: number[];
};

export type UploadError = "bad_path" | "missing" | "too_large" | "not_an_image" | "wrong_type" | "too_many_pixels";

export function newUploadPath(mime: string, now = new Date()): string {
  const ext = EXT_BY_MIME[mime as UploadMime];
  if (!ext) throw new Error("unsupported_type");
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `uploads/${yyyy}/${mm}/${randomBytes(16).toString("hex")}.${ext}`;
}

export function isUploadPath(path: string): boolean {
  return PATH_RE.test(path);
}

export function renditionPath(original: string, width: number): string {
  const m = PATH_RE.exec(original);
  if (!m) throw new Error("bad_path");
  return `renditions/${m[1]}/${m[2]}/${m[3]}-${width}.webp`;
}

export function publicUrl(path: string, supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""): string {
  return `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${path}`;
}

export function srcsetFor(path: string, renditions: number[], width: number, supabaseUrl?: string): string {
  return [
    ...renditions.map((w) => `${publicUrl(renditionPath(path, w), supabaseUrl)} ${w}w`),
    `${publicUrl(path, supabaseUrl)} ${width}w`
  ].join(", ");
}

/** Validates a raw upload from staging; if it is a real image, writes a cleaned original and renditions to the public bucket. The raw upload is always deleted. */
export async function processUpload(
  store: MediaStore,
  path: string,
  opts: { maxPixels?: number; maxBytes?: number } = {}
): Promise<{ ok: true; info: UploadInfo } | { ok: false; error: UploadError }> {
  const m = PATH_RE.exec(path);
  if (!m) return { ok: false, error: "bad_path" };
  const ext = m[4] as keyof typeof FORMAT_BY_EXT;

  const bytes = await store.downloadStaged(path);
  if (!bytes) return { ok: false, error: "missing" };
  const reject = async (error: UploadError) => {
    await store.removeStaged([path]);
    return { ok: false as const, error };
  };
  if (bytes.length > (opts.maxBytes ?? MAX_BYTES)) return reject("too_large");

  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(bytes, { limitInputPixels: false }).metadata();
  } catch {
    return reject("not_an_image");
  }
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format)) return reject("not_an_image");
  if (meta.format !== FORMAT_BY_EXT[ext]) return reject("wrong_type");
  if (!meta.width || !meta.height) return reject("not_an_image");
  if (meta.width * meta.height > (opts.maxPixels ?? MAX_PIXELS)) return reject("too_many_pixels");

  // Apply EXIF rotation, then drop all metadata (GPS and camera data) from the stored original.
  let clean: Buffer;
  let width: number;
  let height: number;
  try {
    const out = await sharp(bytes).rotate().toFormat(meta.format, { quality: 90 }).toBuffer({ resolveWithObject: true });
    clean = out.data;
    width = out.info.width;
    height = out.info.height;
  } catch {
    return reject("not_an_image");
  }
  await store.upload(path, clean, `image/${meta.format}`);

  const renditions: number[] = [];
  for (const w of RENDITION_WIDTHS) {
    if (w >= width) continue;
    const webp = await sharp(clean).resize({ width: w }).webp({ quality: 80 }).toBuffer();
    await store.upload(renditionPath(path, w), webp, "image/webp");
    renditions.push(w);
  }

  await store.removeStaged([path]);
  const fileType = meta.format === "jpeg" ? "JPEG" : meta.format === "png" ? "PNG" : "WEBP";
  return { ok: true, info: { fileType, width, height, sizeBytes: clean.length, renditions } };
}

export type MediaUsage = { kind: "article" | "category" | "author" | "settings"; id: string; label: string; status?: string };

/** An image can be deleted only when nothing points at it. Trashed articles count until the Trash is emptied. */
export function canDelete(usages: MediaUsage[]): boolean {
  return usages.length === 0;
}
