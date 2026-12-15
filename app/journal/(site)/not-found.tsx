import Link from "next/link";
import { getJournalLang } from "@/lib/journal/i18n";

export default async function JournalNotFound() {
  const lang = await getJournalLang();
  return (
    <section className="flex max-w-2xl flex-col items-start gap-4 py-12">
      <p className="font-accent text-8xl italic leading-none text-british">404</p>
      <h1 className="jn-title text-3xl text-obsidian">{lang === "km" ? "រកមិនឃើញទំព័រនេះទេ" : "This page could not be found"}</h1>
      <Link href="/journal" className="jn-press flex min-h-[48px] items-center bg-british px-6 text-[15px] text-ivory hover:bg-forest">
        {lang === "km" ? "ត្រឡប់ទៅទស្សនាវដ្តី" : "Back to the Journal"}
      </Link>
    </section>
  );
}
