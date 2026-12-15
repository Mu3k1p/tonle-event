import type { ReactNode } from "react";

/** Page title set straight on the sheet, closed by a rule. */
export function PageHead({ title, lead, note, children }: { title: string; lead?: string; note?: string; children?: ReactNode }) {
  return (
    <header className={children ? "" : "border-b border-obsidian pb-7"}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="jn-title text-balance text-4xl text-obsidian sm:text-6xl">{title}</h1>
        {note && <p className="shrink-0 text-[13px] text-obsidian/75">{note}</p>}
      </div>
      {lead && <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-obsidian/85">{lead}</p>}
      {children}
    </header>
  );
}
