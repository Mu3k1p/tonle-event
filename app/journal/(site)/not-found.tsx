import Link from "next/link";
import { getJournalLang } from "@/lib/journal/i18n";

export default async function JournalNotFound() {
  const lang = await getJournalLang();
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
      <p className="text-6xl font-extrabold text-stone">404</p>
      <h1 className="text-2xl font-extrabold text-obsidian">{lang === "km" ? "រកមិនឃើញទំព័រនេះទេ" : "This page could not be found"}</h1>
      <Link href="/journal" className="rounded-pill bg-forest px-5 py-2.5 text-sm font-bold text-ivory hover:bg-british">
        {lang === "km" ? "ត្រឡប់ទៅទស្សនាវដ្តី" : "Back to the Journal"}
      </Link>
    </section>
  );
}
