import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"input"> & {
  invalid?: boolean;
};

const base =
  "tap w-full rounded-card border bg-ivory px-3 text-base text-obsidian placeholder:text-obsidian/40 focus:outline-none focus:ring-2 focus:ring-british/30";

export function Input({ invalid, className = "", ...rest }: Props) {
  const border = invalid ? "border-danger" : "border-stone";
  return <input {...rest} className={`${base} ${border} ${className}`} />;
}
