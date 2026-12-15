import { jt, type JournalLang } from "@/lib/journal/i18n";
import { NewsletterForm } from "./NewsletterForm";

/** The foot of the page: a word from TONLE on the left, the newsletter on the right. */
export function ClosingColumns({ lang, brandHref, newsletter }: { lang: JournalLang; brandHref: string; newsletter: boolean }) {
  return (
    <div className="grid border-t-2 border-obsidian lg:grid-cols-2">
      <section className="py-8 lg:pr-10">
        <p className={`text-balance text-british ${lang === "en" ? "font-accent text-[2.6rem] italic leading-[1.05]" : "font-khmer text-3xl leading-[1.6]"}`}>{jt(lang, "home.bannerTitle")}</p>
        <p className="mt-3 max-w-[50ch] text-[15px] leading-relaxed text-obsidian/80">{jt(lang, "home.workBody")}</p>
        <a href={brandHref} className="mt-4 inline-flex min-h-[44px] items-center text-[15px] text-british"><span className="jn-underline jn-underline-on">{jt(lang, "home.workCta")}</span></a>
      </section>
      {newsletter && (
        <div className="border-t border-obsidian/20 py-8 lg:border-l lg:border-t-0 lg:pl-10">
          <NewsletterForm lang={lang} labels={{
            title: jt(lang, "home.newsletterTitle"), lead: jt(lang, "home.newsletterLead"), emailLabel: jt(lang, "home.emailLabel"),
            placeholder: jt(lang, "home.emailPlaceholder"), subscribe: jt(lang, "home.subscribe"),
            thanks: jt(lang, "home.newsletterThanks"), failed: jt(lang, "home.newsletterFailed")
          }} />
        </div>
      )}
    </div>
  );
}
