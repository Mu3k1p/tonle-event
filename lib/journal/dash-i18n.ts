// Dashboard labels as Khmer/English pairs, kept next to the code that shows them.
"use client";

import { useI18n } from "@/lib/i18n/provider";

export type Pair = { km: string; en: string };

export function useT() {
  const { lang } = useI18n();
  const l: "km" | "en" = lang === "en" ? "en" : "km";
  return Object.assign((p: Pair, vars?: Record<string, string | number>) => {
    let s = p[l];
    for (const [k, v] of Object.entries(vars ?? {})) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }, { lang: l });
}

export const STATUS_LABEL: Record<string, Pair> = {
  draft: { km: "សេចក្តីព្រាង", en: "Draft" },
  in_review: { km: "កំពុងត្រួតពិនិត្យ", en: "In review" },
  scheduled: { km: "បានកំណត់ពេល", en: "Scheduled" },
  published: { km: "បានផ្សាយ", en: "Published" },
  archived: { km: "បណ្ណសារ", en: "Archived" },
  trash: { km: "ធុងសំរាម", en: "Trash" }
};

export const ACTION_LABEL: Record<string, Pair> = {
  submit: { km: "ដាក់ឱ្យត្រួតពិនិត្យ", en: "Submit for review" },
  return_to_draft: { km: "ប្រគល់ទៅសេចក្តីព្រាង", en: "Return to draft" },
  approve_publish: { km: "អនុម័ត និងផ្សាយ", en: "Approve and publish" },
  publish: { km: "ផ្សាយឥឡូវ", en: "Publish now" },
  schedule: { km: "កំណត់ពេលផ្សាយ", en: "Schedule" },
  unschedule: { km: "បោះបង់ការកំណត់ពេល", en: "Cancel schedule" },
  unpublish: { km: "ឈប់ផ្សាយ", en: "Unpublish" },
  archive: { km: "ដាក់ក្នុងបណ្ណសារ", en: "Archive" },
  restore: { km: "ស្តារឡើងវិញ", en: "Restore" },
  trash: { km: "ផ្លាស់ទៅធុងសំរាម", en: "Move to Trash" },
  delete_permanently: { km: "លុបជាអចិន្ត្រៃយ៍", en: "Delete forever" }
};

export const MISSING_LABEL: Record<string, Pair> = {
  title: { km: "ចំណងជើង", en: "a title" },
  excerpt: { km: "សេចក្តីសង្ខេប", en: "a summary" },
  cover: { km: "រូបក្រប", en: "a cover image" },
  cover_alt: { km: "អត្ថបទជំនួសរូបក្រប", en: "cover alt text" },
  content: { km: "ខ្លឹមសារ", en: "body text" }
};

export const STATUS_STYLE: Record<string, string> = {
  draft: "bg-stone/60 text-obsidian",
  in_review: "bg-warning-soft text-warning",
  scheduled: "bg-info-soft text-info",
  published: "bg-success-soft text-success",
  archived: "bg-obsidian/10 text-obsidian/70",
  trash: "bg-danger-soft text-danger"
};
