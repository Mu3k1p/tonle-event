import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"select"> & {
  invalid?: boolean;
};

const base =
  "tap w-full appearance-none rounded-card border bg-ivory px-3 pr-10 text-base text-obsidian focus:outline-none focus:ring-2 focus:ring-british/30";

const chevron =
  "bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 12 12%22><path fill=%22%23121212%22 d=%22M2 4l4 4 4-4z%22/></svg>')] bg-no-repeat bg-[right_12px_center]";

export function Select({ invalid, className = "", children, ...rest }: Props) {
  const border = invalid ? "border-danger" : "border-stone";
  return (
    <select {...rest} className={`${base} ${border} ${chevron} ${className}`}>
      {children}
    </select>
  );
}
