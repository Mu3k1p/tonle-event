import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"textarea"> & {
  invalid?: boolean;
};

const base =
  "w-full rounded-card border bg-ivory px-3 py-2 text-base text-obsidian placeholder:text-obsidian/40 focus:outline-none focus:ring-2 focus:ring-british/30";

export function Textarea({ invalid, className = "", rows = 3, ...rest }: Props) {
  const border = invalid ? "border-danger" : "border-stone";
  return (
    <textarea {...rest} rows={rows} className={`${base} ${border} ${className}`} />
  );
}
