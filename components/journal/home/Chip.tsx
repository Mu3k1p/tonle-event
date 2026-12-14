import { chipClass } from "./pillar";

export function Chip({ slug, label, className = "" }: { slug?: string | null; label: string; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-pill px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${chipClass(slug)} ${className}`}>
      {label}
    </span>
  );
}
