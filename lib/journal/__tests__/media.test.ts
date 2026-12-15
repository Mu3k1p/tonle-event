import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { canDelete, newUploadPath, processUpload, publicUrl, renditionPath, srcsetFor, type MediaStore } from "@/lib/journal/media";

// `staged` is the private staging bucket, `files` the public one.
function memoryStore(initial: Record<string, Buffer> = {}) {
  const staged = new Map(Object.entries(initial));
  const files = new Map<string, Buffer>();
  const store: MediaStore = {
    async downloadStaged(p) { return staged.get(p) ?? null; },
    async removeStaged(paths) { for (const p of paths) staged.delete(p); },
    async upload(p, bytes) { files.set(p, bytes); },
    async remove(paths) { for (const p of paths) files.delete(p); }
  };
  return { store, files, staged };
}

const PATH_PNG = "uploads/2026/12/0123456789abcdef0123456789abcdef.png";
const PATH_JPG = "uploads/2026/12/fedcba9876543210fedcba9876543210.jpg";

async function png(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: { r: 27, g: 67, b: 50 } } }).png().toBuffer();
}

describe("upload paths", () => {
  it("are dated, random and match the database rule", () => {
    const p = newUploadPath("image/webp", new Date("2026-03-05T00:00:00Z"));
    expect(p).toMatch(/^uploads\/2026\/03\/[a-f0-9]{32}\.webp$/);
    expect(newUploadPath("image/png")).not.toBe(newUploadPath("image/png"));
  });

  it("refuse anything that is not JPEG, PNG or WebP", () => {
    expect(() => newUploadPath("image/svg+xml")).toThrow();
  });

  it("name renditions next to the original", () => {
    expect(renditionPath(PATH_PNG, 960)).toBe("renditions/2026/12/0123456789abcdef0123456789abcdef-960.webp");
    expect(srcsetFor(PATH_PNG, [480, 960], 1200, "https://x.supabase.co")).toBe(
      `${publicUrl("renditions/2026/12/0123456789abcdef0123456789abcdef-480.webp", "https://x.supabase.co")} 480w, ` +
      `${publicUrl("renditions/2026/12/0123456789abcdef0123456789abcdef-960.webp", "https://x.supabase.co")} 960w, ` +
      `${publicUrl(PATH_PNG, "https://x.supabase.co")} 1200w`
    );
  });
});

describe("processUpload", () => {
  it("accepts a real PNG and writes renditions smaller than the original", async () => {
    const { store, files, staged } = memoryStore({ [PATH_PNG]: await png(2000, 1000) });
    const result = await processUpload(store, PATH_PNG);
    expect(staged.size).toBe(0);
    expect(files.has(PATH_PNG)).toBe(true);
    expect(result).toMatchObject({ ok: true, info: { fileType: "PNG", width: 2000, height: 1000, renditions: [480, 960, 1600] } });
    expect(files.has(renditionPath(PATH_PNG, 1600))).toBe(true);
    const meta = await sharp(files.get(renditionPath(PATH_PNG, 480))!).metadata();
    expect([meta.format, meta.width]).toEqual(["webp", 480]);
  });

  it("skips renditions wider than a small original", async () => {
    const { store } = memoryStore({ [PATH_PNG]: await png(700, 400) });
    expect(await processUpload(store, PATH_PNG)).toMatchObject({ ok: true, info: { renditions: [480] } });
  });

  it("rejects and deletes a text file renamed .jpg", async () => {
    const { store, files, staged } = memoryStore({ [PATH_JPG]: Buffer.from("hello, not an image") });
    expect(await processUpload(store, PATH_JPG)).toEqual({ ok: false, error: "not_an_image" });
    expect(staged.has(PATH_JPG)).toBe(false);
    expect(files.size).toBe(0);
  });

  it("rejects and deletes an SVG, even named .png", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');
    const { store, files, staged } = memoryStore({ [PATH_PNG]: svg });
    expect(await processUpload(store, PATH_PNG)).toMatchObject({ ok: false });
    expect(staged.has(PATH_PNG)).toBe(false);
    expect(files.size).toBe(0);
  });

  it("rejects a PNG pretending to be a JPEG", async () => {
    const { store, files, staged } = memoryStore({ [PATH_JPG]: await png(100, 100) });
    expect(await processUpload(store, PATH_JPG)).toEqual({ ok: false, error: "wrong_type" });
    expect(staged.has(PATH_JPG)).toBe(false);
    expect(files.size).toBe(0);
  });

  it("rejects images over the pixel limit", async () => {
    const { store, files, staged } = memoryStore({ [PATH_PNG]: await png(300, 300) });
    expect(await processUpload(store, PATH_PNG, { maxPixels: 50_000 })).toEqual({ ok: false, error: "too_many_pixels" });
    expect(staged.has(PATH_PNG)).toBe(false);
    expect(files.size).toBe(0);
  });

  it("rejects a path outside the uploads folder without touching storage", async () => {
    const { store } = memoryStore();
    expect(await processUpload(store, "../secrets/x.png")).toEqual({ ok: false, error: "bad_path" });
  });

  it("reports a missing upload", async () => {
    const { store } = memoryStore();
    expect(await processUpload(store, PATH_PNG)).toEqual({ ok: false, error: "missing" });
  });
});

describe("canDelete", () => {
  it("allows deleting unused images only", () => {
    expect(canDelete([])).toBe(true);
    expect(canDelete([{ kind: "article", id: "a", label: "Story", status: "published" }])).toBe(false);
    expect(canDelete([{ kind: "category", id: "c", label: "Pillar" }])).toBe(false);
  });
});
