import { TokenAction } from "@/components/journal/newsletter/TokenAction";
import { getJournalLang } from "@/lib/journal/i18n";

export const dynamic = "force-dynamic";
export const metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const lang = await getJournalLang();
  const { token = "" } = await searchParams;
  const km = lang === "km";
  return (
    <div className="py-10">
      <TokenAction endpoint="/api/journal/newsletter/unsubscribe" token={token} labels={{
        title: km ? "ឈប់ជាវ" : "Unsubscribe",
        lead: km ? "ចុចប៊ូតុងខាងក្រោម ហើយយើងនឹងឈប់ផ្ញើអ៊ីមែលទៅអ្នក។" : "Press the button and we will stop emailing you.",
        button: km ? "ឈប់ជាវ" : "Unsubscribe",
        done: km ? "អ្នកបានឈប់ជាវហើយ។ យើងនឹងមិនផ្ញើអ៊ីមែលទៀតទេ។" : "You are unsubscribed. We will not email you again.",
        failed: km ? "តំណនេះមិនត្រឹមត្រូវទេ។" : "This link is not valid."
      }} />
    </div>
  );
}
