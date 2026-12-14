import { z } from "zod";
import { journalDb } from "@/lib/journal/db";
import { check, staffRoute } from "@/lib/journal/route";

export const runtime = "nodejs";

const url = z.string().trim().max(300).refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a full address starting with https://");
const Body = z.discriminatedUnion("op", [
  z.object({ op: z.literal("get") }),
  z.object({
    op: z.literal("save"),
    publicationDescription: z.string().trim().max(300), brandSiteUrl: url, contactEmail: z.union([z.literal(""), z.string().trim().email().max(200)]),
    instagramUrl: url, facebookUrl: url, linkedinUrl: url, youtubeUrl: url, tiktokUrl: url,
    logoId: z.string().uuid().nullable(), defaultSocialImageId: z.string().uuid().nullable(),
    trashRetentionDays: z.number().int().min(1).max(365), newsletterEnabled: z.boolean()
  })
]);

export const POST = staffRoute(["admin"], Body, async (b, s) => {
  const db = journalDb();
  if (b.op === "get") return { settings: check(await db.from("settings").select("*").eq("workspace_id", s.workspaceId).maybeSingle()) };
  check(await db.from("settings").upsert({
    workspace_id: s.workspaceId, publication_description: b.publicationDescription, brand_site_url: b.brandSiteUrl,
    contact_email: b.contactEmail, instagram_url: b.instagramUrl, facebook_url: b.facebookUrl, linkedin_url: b.linkedinUrl,
    youtube_url: b.youtubeUrl, tiktok_url: b.tiktokUrl, logo_id: b.logoId, default_social_image_id: b.defaultSocialImageId,
    trash_retention_days: b.trashRetentionDays, newsletter_enabled: b.newsletterEnabled
  }));
  await db.from("activity_log").insert({ workspace_id: s.workspaceId, actor_user_id: s.userId, verb: "settings.saved", target_type: "settings" });
  return { ok: true };
});
