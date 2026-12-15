// Sample content for the Journal on a DEVELOPMENT database only.
// Run: node --env-file=.env.local scripts/journal-seed-dev.ts --dev
// Safe to re-run: articles are matched by slug and left alone if they exist.
// Covers are drawn here in TONLE colours, so no outside images are needed.
import { randomBytes, createHash } from "node:crypto";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
// Node runs this file directly (type stripping), which needs the .ts extension.
// @ts-expect-error TS5097: allowImportingTsExtensions is off in the shared tsconfig
import { processUpload, newUploadPath, BUCKET, STAGING_BUCKET, type MediaStore } from "../lib/journal/media.ts";

if (!process.argv.includes("--dev") || process.env.VERCEL_ENV === "production") {
  console.error("Refusing to run: pass --dev, and never on production.");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const ws = process.env.JOURNAL_WORKSPACE_ID!;
if (!url || !key || !ws) throw new Error("Fill NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and JOURNAL_WORKSPACE_ID in .env.local");

const sb = createClient(url, key, { auth: { persistSession: false } });
const db = sb.schema("journal");
const bucket = sb.storage.from(BUCKET);
const staging = sb.storage.from(STAGING_BUCKET);
const store: MediaStore = {
  async downloadStaged(p) { const { data } = await staging.download(p); return data ? Buffer.from(await data.arrayBuffer()) : null; },
  async removeStaged(paths) { await staging.remove(paths); },
  async upload(p, bytes, contentType) { const { error } = await bucket.upload(p, bytes, { contentType, upsert: true }); if (error) throw error; },
  async remove(paths) { await bucket.remove(paths); }
};

// ---------------------------------------------------------------- covers
const PALETTES = [
  ["#0B2E22", "#1B4332", "#A1703B", "#F5F1E8"],
  ["#1B4332", "#2F5D50", "#D9D4C7", "#A1703B"],
  ["#121212", "#0B2E22", "#C9A66B", "#F5F1E8"],
  ["#A1703B", "#8C4B2F", "#F5F1E8", "#0B2E22"],
  ["#D9D4C7", "#F5F1E8", "#1B4332", "#A1703B"],
  ["#2F5D50", "#0B2E22", "#F5F1E8", "#C9A66B"]
];

function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}

function coverSvg(i: number): string {
  const r = rng(i * 7919 + 17);
  const [bg, mid, accent, light] = PALETTES[i % PALETTES.length];
  const W = 1600, H = 1000;
  const parts: string[] = [
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${mid}"/></linearGradient>`,
    `<radialGradient id="glow" cx="0.7" cy="0.3" r="0.6"><stop offset="0" stop-color="${accent}" stop-opacity="0.55"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs>`,
    `<rect width="${W}" height="${H}" fill="url(#g)"/>`,
    `<rect width="${W}" height="${H}" fill="url(#glow)"/>`
  ];
  const style = i % 4;
  if (style === 0) {
    for (let k = 0; k < 7; k++) {
      const y = 380 + k * 70;
      parts.push(`<path d="M0 ${y} C ${400 + r() * 200} ${y - 160 * r()}, ${1000 + r() * 200} ${y + 160 * r()}, ${W} ${y - 40}" stroke="${k % 2 ? light : accent}" stroke-opacity="${0.18 + k * 0.06}" stroke-width="${3 + k}" fill="none"/>`);
    }
  } else if (style === 1) {
    for (let k = 0; k < 5; k++) {
      parts.push(`<circle cx="${300 + r() * 1000}" cy="${200 + r() * 600}" r="${120 + r() * 260}" fill="${k % 2 ? light : accent}" fill-opacity="${0.08 + r() * 0.2}"/>`);
    }
    parts.push(`<circle cx="${W * 0.72}" cy="${H * 0.42}" r="190" fill="none" stroke="${light}" stroke-opacity="0.5" stroke-width="3"/>`);
  } else if (style === 2) {
    for (let x = 0; x < W; x += 80) parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${light}" stroke-opacity="0.06"/>`);
    for (let y = 0; y < H; y += 80) parts.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${light}" stroke-opacity="0.06"/>`);
    for (let k = 0; k < 6; k++) {
      const w = 160 + r() * 360, h = 100 + r() * 260;
      parts.push(`<rect x="${r() * (W - w)}" y="${r() * (H - h)}" width="${w}" height="${h}" rx="18" fill="${k % 2 ? accent : light}" fill-opacity="${0.12 + r() * 0.25}"/>`);
    }
  } else {
    parts.push(`<polygon points="0,${H} ${W * 0.45},${H * 0.35} ${W * 0.75},${H} " fill="${accent}" fill-opacity="0.35"/>`);
    parts.push(`<polygon points="${W * 0.35},${H} ${W * 0.7},${H * 0.2} ${W},${H * 0.7} ${W},${H}" fill="${light}" fill-opacity="0.16"/>`);
    parts.push(`<circle cx="${W * 0.78}" cy="${H * 0.22}" r="90" fill="${light}" fill-opacity="0.8"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join("")}</svg>`;
}

async function makeCover(i: number, alt: string): Promise<string> {
  const jpeg = await sharp(Buffer.from(coverSvg(i))).jpeg({ quality: 88 }).toBuffer();
  const path = newUploadPath("image/jpeg");
  const up = await staging.upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
  if (up.error) throw up.error;
  const res = await processUpload(store, path);
  if (!res.ok) throw new Error(`cover ${i}: ${res.error}`);
  const { data, error } = await db.from("media").insert({
    workspace_id: ws, path, original_name: `sample-cover-${i + 1}.jpg`, file_type: res.info.fileType,
    width: res.info.width, height: res.info.height, size_bytes: res.info.sizeBytes, renditions: res.info.renditions,
    alt_text: alt
  }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

// ---------------------------------------------------------------- content
type Sample = {
  slug: string; title: string; excerpt: string; category: string; type: string; lang?: "km" | "en";
  author: number; hoursAgo: number; featured?: boolean; selected?: number; views: number;
  body: string[]; project?: { client: string; industry: string; year: number; deliverables: string };
};

const AUTHORS = [
  { name: "TONLE Studio", slug: "tonle-studio", position: "Editorial team" },
  { name: "Sophea Kim", slug: "sophea-kim", position: "Creative director" },
  { name: "Vannak Chea", slug: "vannak-chea", position: "Lead developer" }
];

const SAMPLES: Sample[] = [
  { slug: "rebuilding-a-riverside-hotel-booking-site", title: "Rebuilding a riverside hotel's booking site", category: "portfolio-projects", type: "project", author: 2, hoursAgo: 5, featured: true, views: 240,
    excerpt: "A slow, confusing booking flow was costing direct reservations. Here is how we rebuilt it around the guest's first three questions.",
    body: ["The hotel's old site asked guests to choose a room before showing prices or dates. Most visitors left at that step.", "We started by watching how guests actually booked: dates first, then price, then the room.", "The new flow loads in under two seconds on a mid-range phone and puts availability on the first screen.", "Direct bookings are now tracked separately from agency bookings, so the team can see what the site contributes."],
    project: { client: "Riverside hotel (sample)", industry: "Hospitality", year: 2026, deliverables: "Website\nBooking flow\nPhotography" } },
  { slug: "a-brand-film-for-a-coffee-roaster", title: "A brand film for a Phnom Penh coffee roaster", category: "portfolio-projects", type: "project", author: 1, hoursAgo: 30, selected: 1, views: 180,
    excerpt: "Ninety seconds, one roasting day, no voice-over. How a small crew told the story of a bean from sack to cup.",
    body: ["The brief was simple: show the craft without explaining it.", "We filmed a single roasting day from 5am, using natural light from the warehouse doors.", "The final cut runs ninety seconds and has been cut down to three short versions for social channels."],
    project: { client: "Coffee roaster (sample)", industry: "Food and drink", year: 2026, deliverables: "Brand film\nSocial cut-downs" } },
  { slug: "product-photography-for-a-silk-workshop", title: "Product photography for a silk workshop in Takeo", category: "portfolio-projects", type: "project", author: 1, hoursAgo: 75, views: 95,
    excerpt: "Silk changes colour with every angle. We built a simple lighting setup the workshop can now reuse on its own.",
    body: ["Silk reflects light differently from every direction, which makes colour accuracy hard.", "We used two soft lights and a fixed camera position so every product is photographed the same way.", "The workshop team now photographs new pieces themselves using the same setup."],
    project: { client: "Silk workshop (sample)", industry: "Textiles", year: 2025, deliverables: "Product photography\nLighting guide" } },
  { slug: "website-for-a-language-school", lang: "km", title: "គេហទំព័រថ្មីសម្រាប់សាលាភាសាមួយ", category: "portfolio-projects", type: "project", author: 3, hoursAgo: 120, selected: 3, views: 150,
    excerpt: "សាលាត្រូវការទំព័រចុះឈ្មោះដែលឪពុកម្ដាយអាចប្រើបានលើទូរស័ព្ទ ក្នុងរយៈពេលតិចជាងមួយនាទី។",
    body: ["ឪពុកម្ដាយភាគច្រើនចូលមើលគេហទំព័រតាមទូរស័ព្ទ ពេលល្ងាច។", "យើងបានកាត់បន្ថយទម្រង់ចុះឈ្មោះមកត្រឹមប្រាំចន្លោះ។", "ឥឡូវនេះ សាលាទទួលបានការចុះឈ្មោះតាមអនឡាញច្រើនជាងមុន។"],
    project: { client: "សាលាភាសា (គំរូ)", industry: "Education", year: 2026, deliverables: "Website\nRegistration form" } },
  { slug: "planning-a-two-day-shoot-in-a-week", title: "How we plan a two-day shoot in under a week", category: "creative-process", type: "process", author: 2, hoursAgo: 9, selected: 2, views: 210,
    excerpt: "Shot lists, location checks and a single shared document. The planning routine behind our fastest productions.",
    body: ["Every shoot starts with one shared document that holds the shot list, call times and contacts.", "We visit each location at the same hour we plan to film, so the light is never a surprise.", "The last planning day is kept free for things that go wrong."] },
  { slug: "colour-grading-for-real-screens", title: "Colour grading for screens people actually use", category: "creative-process", type: "process", author: 1, hoursAgo: 52, views: 70,
    excerpt: "Most viewers watch on a phone at full brightness. We now check every grade on three cheap phones before delivery.",
    body: ["A grade that looks right on a calibrated monitor can look flat on a phone.", "We keep three common phones on the desk and review every export on them.", "Skin tones and shadows are the two things we check first."] },
  { slug: "from-idea-to-script-short-video", lang: "km", title: "ពីគំនិតទៅជាស្គ្រីប៖ ការរៀបចំវីដេអូខ្លី", category: "creative-process", type: "process", author: 2, hoursAgo: 96, views: 120,
    excerpt: "វីដេអូខ្លីល្អ ចាប់ផ្ដើមពីប្រយោគមួយដែលច្បាស់លាស់ មុនពេលបើកកាមេរ៉ា។",
    body: ["យើងសរសេរគោលបំណងនៃវីដេអូជាប្រយោគតែមួយ។", "បន្ទាប់មក យើងរៀបចំរូបភាពសំខាន់ៗចំនួនប្រាំ។", "ស្គ្រីបចុងក្រោយ ត្រូវអានឮៗ ដើម្បីពិនិត្យល្បឿន។"] },
  { slug: "why-small-business-sites-lose-mobile-visitors", title: "Why most small business sites lose visitors on mobile", category: "industry-insights", type: "insight", author: 3, hoursAgo: 14, views: 260,
    excerpt: "Large images, pop-ups and tiny buttons. Three fixes that make the biggest difference, in order of effort.",
    body: ["Most visitors to a small business site arrive on a phone, often on a slow connection.", "Resizing images is the cheapest fix and usually the most effective.", "Removing pop-ups on mobile and making buttons at least 48 pixels tall come next."] },
  { slug: "what-a-google-business-profile-does", title: "What a Google Business Profile does for a local shop", category: "industry-insights", type: "insight", author: 1, hoursAgo: 60, views: 140,
    excerpt: "For many customers the map listing is the first impression, before the website. Keeping it accurate is a small weekly job.",
    body: ["Customers searching nearby often see the map listing before any website.", "Opening hours, photos and replies to reviews are the parts that matter most.", "Ten minutes a week is usually enough to keep a profile accurate."] },
  { slug: "short-or-long-video", title: "Short video or long video? Matching format to goal", category: "industry-insights", type: "insight", author: 2, hoursAgo: 150, views: 60,
    excerpt: "Short clips build reach; longer films build trust. Most businesses need both, in a ratio that depends on what they sell.",
    body: ["Short clips are good at reaching new people.", "Longer films help people decide, especially for higher-priced services.", "We usually plan one longer piece and cut several short ones from the same footage."] },
  { slug: "tonle-opens-a-second-editing-suite", title: "TONLE opens a second editing suite", category: "brand-culture", type: "announcement", author: 1, hoursAgo: 3, views: 90,
    excerpt: "More room for colour and sound work, and shorter waiting times for client reviews.",
    body: ["Our second editing suite is now open in the studio.", "It is set up for colour grading and sound mixing.", "Clients can book review sessions in person or join remotely."] },
  { slug: "meet-the-tonle-team", lang: "km", title: "ស្គាល់ក្រុមការងារ TONLE", category: "brand-culture", type: "announcement", author: 1, hoursAgo: 200, views: 110,
    excerpt: "អ្នកអភិវឌ្ឍ អ្នកថតរូប និងអ្នកកាត់តវីដេអូ ដែលនៅពីក្រោយគម្រោងនីមួយៗ។",
    body: ["ក្រុមការងាររបស់យើង រួមមានអ្នកអភិវឌ្ឍគេហទំព័រ អ្នកថតរូប និងអ្នកកាត់តវីដេអូ។", "យើងធ្វើការជាក្រុមតូចៗ សម្រាប់គម្រោងនីមួយៗ។"] },
  { slug: "what-happens-in-a-discovery-session", title: "What happens in a website discovery session", category: "services-solutions", type: "service", author: 3, hoursAgo: 40, views: 85,
    excerpt: "Two hours, one whiteboard and a short list of decisions. What we ask, and what you leave with.",
    body: ["A discovery session is where we agree what the website must do before any design starts.", "We ask who the visitors are, what they need to find, and what the business wants them to do.", "You leave with a one-page summary and a rough timeline."] },
  { slug: "what-a-maintenance-plan-covers", title: "Ongoing care: what a maintenance plan covers", category: "services-solutions", type: "service", author: 3, hoursAgo: 260, views: 40,
    excerpt: "Updates, backups and a monthly check. What is included, and what is not.",
    body: ["A maintenance plan covers security updates, backups and a monthly health check.", "Content changes and new features are quoted separately.", "Every month you receive a short report of what was done."] }
];

// ---------------------------------------------------------------- run
async function main() {
  const { data: cats, error: catErr } = await db.from("categories").select("id, slug").eq("workspace_id", ws);
  if (catErr || !cats?.length) throw new Error("No categories. Run journal.bootstrap_workspace first.");
  const catId = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

  const authorIds: string[] = [];
  for (const a of AUTHORS) {
    const { data, error } = await db.from("authors").upsert({ workspace_id: ws, ...a }, { onConflict: "workspace_id,slug" }).select("id").single();
    if (error) throw error;
    authorIds.push(data.id);
  }

  let created = 0;
  for (const [i, s] of SAMPLES.entries()) {
    const exists = await db.from("articles").select("id").eq("workspace_id", ws).eq("slug", s.slug).maybeSingle();
    if (exists.data) continue;
    const coverId = await makeCover(i, `Abstract cover for: ${s.title}`);
    const blocks = s.body.map((text, k) => (k === 1 && s.body.length > 3
      ? { type: "header", data: { text: s.lang === "km" ? "របៀបដែលយើងធ្វើ" : "What we did", level: 2 } }
      : null)).filter(Boolean);
    const content = { blocks: [...s.body.slice(0, 1).map((t) => ({ type: "paragraph", data: { text: t } })), ...blocks, ...s.body.slice(1).map((t) => ({ type: "paragraph", data: { text: t } }))] };
    const text = s.body.join(" ");
    const { data: art, error } = await db.from("articles").insert({
      workspace_id: ws, title: s.title, slug: s.slug, excerpt: s.excerpt, article_type: s.type, language: s.lang ?? "en",
      content, content_text: text, status: "published", category_id: catId[s.category], author_id: authorIds[s.author - 1],
      cover_id: coverId, cover_alt: `Abstract cover for: ${s.title}`, is_featured: Boolean(s.featured),
      is_selected: Boolean(s.selected), selected_order: s.selected ?? 0,
      published_at: new Date(Date.now() - s.hoursAgo * 3600_000).toISOString(),
      reading_minutes: Math.max(1, Math.ceil(text.split(/\s+/).length / 200)),
      project_client: s.project?.client ?? "", project_industry: s.project?.industry ?? "",
      project_year: s.project?.year ?? null, project_deliverables: s.project?.deliverables ?? ""
    }).select("id").single();
    if (error) throw new Error(`${s.slug}: ${error.message}`);

    const rows = Array.from({ length: s.views }, () => ({
      workspace_id: ws, article_id: art.id,
      viewed_at: new Date(Date.now() - Math.random() * Math.min(s.hoursAgo, 168) * 3600_000).toISOString(),
      visitor_hash: createHash("sha256").update(randomBytes(8)).digest("hex"),
      device: Math.random() < 0.7 ? "mobile" : "desktop"
    }));
    const v = await db.from("article_views").insert(rows);
    if (v.error) throw v.error;
    await db.from("articles").update({ view_count: s.views }).eq("id", art.id);
    created++;
    console.log(`created ${s.slug}`);
  }
  console.log(`done: ${created} new articles, ${SAMPLES.length - created} already there`);
}

main().catch((e) => { console.error(e); process.exit(1); });
