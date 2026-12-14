// Each pillar gets its own chip colour from the TONLE palette, like section colours in a newspaper.
const CHIP: Record<string, string> = {
  "portfolio-projects": "bg-bronze text-ivory",
  "creative-process": "bg-british text-ivory",
  "industry-insights": "bg-info text-ivory",
  "brand-culture": "bg-obsidian text-ivory",
  "services-solutions": "bg-[#8C4B2F] text-ivory"
};

export function chipClass(slug?: string | null): string {
  return CHIP[slug ?? ""] ?? "bg-forest text-ivory";
}

export function titleFont(language: "km" | "en"): string {
  return language === "km" ? "font-khmer" : "font-latin";
}
