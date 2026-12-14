import { TokenAction } from "@/components/journal/newsletter/TokenAction";
import { getJournalLang } from "@/lib/journal/i18n";

export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm subscription", robots: { index: false, follow: false } };

export default async function Confirm({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const lang = await getJournalLang();
  const { token = "" } = await searchParams;
  const km = lang === "km";
  return (
    <div className="py-10">
      <TokenAction endpoint="/api/journal/newsletter/confirm" token={token} labels={{
        title: km ? "បញ្ជាក់ការជាវ" : "Confirm your subscription",
        lead: km ? "ចុចប៊ូតុងខាងក្រោម ដើម្បីចាប់ផ្តើមទទួលទស្សនាវដ្តីប្រចាំសប្តាហ៍។" : "Press the button to start receiving the weekly journal.",
        button: km ? "បញ្ជាក់" : "Confirm",
        done: km ? "អរគុណ! អ្នកបានជាវរួចហើយ។" : "Thank you. You are subscribed.",
        already: km ? "អ្នកបានជាវរួចហើយ។" : "You are already subscribed.",
        failed: km ? "តំណនេះមិនត្រឹមត្រូវ ឬផុតកំណត់។ សូមជាវម្តងទៀត។" : "This link is not valid. Please subscribe again."
      }} />
    </div>
  );
}
