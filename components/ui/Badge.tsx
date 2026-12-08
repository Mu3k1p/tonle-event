import type { ReactNode } from "react";

type Tone = "neutral" | "forest" | "success" | "warning" | "danger" | "info" | "bronze";

const styles: Record<Tone, string> = {
  neutral: "bg-stone text-obsidian/80",
  forest: "bg-forest/15 text-forest",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  bronze: "bg-bronze/15 text-bronze"
};

export function Badge({
  tone = "neutral",
  children,
  className = ""
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-pill px-2 py-1 text-xs font-medium ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
