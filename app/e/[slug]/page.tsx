import { notFound } from "next/navigation";
import type { Metadata } from "next";
import QRCode from "qrcode";
import { supabaseService } from "@/lib/supabase/server";

type StopPublic = {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  starts_at: string | null;
  ends_at: string | null;
  photo_url: string | null;
  map_url: string | null;
  order_index: number;
};

async function loadEvent(slug: string) {
  const supabase = supabaseService();
  const { data: ws } = await supabase
    .from("workspaces")
    .select("id, name, kind, join_code, public_slug")
    .eq("public_slug", slug)
    .maybeSingle();
  if (!ws) return null;
  const { data: stops } = await supabase
    .from("stops")
    .select(
      "id, name, description, address, starts_at, ends_at, photo_url, map_url, order_index"
    )
    .eq("workspace_id", ws.id)
    .order("order_index", { ascending: true });
  return { ws, stops: (stops ?? []) as StopPublic[] };
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadEvent(slug);
  if (!loaded) return { title: "Event not found" };
  return {
    title: `${loaded.ws.name} · Tonle Events`,
    description: `Join ${loaded.ws.name} on Telegram.`,
    robots: { index: false, follow: false }
  };
}

function telegramDeepLink(code: string): string {
  const bot = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
  if (!bot) return "https://t.me/";
  return `https://t.me/${bot}?start=${encodeURIComponent(code)}`;
}

function formatWhen(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

export default async function PublicEventPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const loaded = await loadEvent(slug);
  if (!loaded) notFound();
  const { ws, stops } = loaded;
  const tgLink = telegramDeepLink(ws.join_code);
  const qrSvg = await QRCode.toString(tgLink, {
    type: "svg",
    margin: 1,
    width: 220,
    color: { dark: "#0E1A14", light: "#F5F1E8" }
  });

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-4 px-4 py-6">
      <header className="rounded-card bg-forest p-6 text-ivory">
        <p className="text-xs uppercase tracking-wider text-ivory/70">
          Tonle Events
        </p>
        <h1 className="mt-1 text-2xl font-semibold">{ws.name}</h1>
      </header>

      <section className="rounded-card bg-white p-5 shadow-e1">
        <p className="text-xs uppercase tracking-wider text-obsidian/60">
          ចូលរួមតាម Telegram · Join on Telegram
        </p>
        <div
          className="mx-auto mt-3 flex justify-center"
          dangerouslySetInnerHTML={{ __html: qrSvg }}
          aria-label="Join QR code"
        />
        <p className="mt-3 text-center text-sm text-obsidian/70">
          ស្កេនជាមួយកាមេរ៉ា ឬចុចខាងក្រោម។
          <br />
          Scan with your phone camera, or tap below.
        </p>
        <a
          href={tgLink}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-card bg-british px-4 py-2 text-base font-semibold text-ivory"
        >
          បើកនៅ Telegram · Open in Telegram
        </a>
        <p className="mt-3 text-center text-xs text-obsidian/60">
          កូដចូល · Join code:{" "}
          <span className="font-mono text-base tracking-widest text-forest">
            {ws.join_code}
          </span>
        </p>
      </section>

      {stops.length > 0 && (
        <section className="rounded-card bg-white p-5 shadow-e1">
          <h2 className="text-base font-semibold text-forest">
            កាលវិភាគ · Schedule
          </h2>
          <ol className="mt-3 space-y-4">
            {stops.map((s) => (
              <li key={s.id} className="border-l-2 border-stone pl-3">
                <p className="text-sm font-semibold text-obsidian">{s.name}</p>
                {s.starts_at && (
                  <p className="text-xs text-obsidian/60">
                    {formatWhen(s.starts_at)}
                    {s.ends_at ? " – " + formatWhen(s.ends_at) : ""}
                  </p>
                )}
                {s.address && (
                  <p className="text-xs text-obsidian/70">{s.address}</p>
                )}
                {s.description && (
                  <p className="mt-1 whitespace-pre-line text-sm text-obsidian">
                    {s.description}
                  </p>
                )}
                {s.map_url && (
                  <a
                    href={s.map_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-xs font-medium text-british underline"
                  >
                    បើកផែនទី · Open map
                  </a>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="py-6 text-center text-xs text-obsidian/60">
        ដំណើរការដោយ Tonle Technologies
      </footer>
    </main>
  );
}
