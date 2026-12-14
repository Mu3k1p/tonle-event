export function WorkWithTonle({ title, body, cta, href }: { title: string; body: string; cta: string; href: string }) {
  return (
    <section className="rounded-[1.25rem] border border-dashed border-bronze/50 bg-ivory p-5">
      <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-bronze">TONLE</p>
      <h2 className="mt-2 text-base font-extrabold text-obsidian">{title}</h2>
      <p className="mt-1 text-xs text-obsidian/70">{body}</p>
      <a href={href} className="mt-4 inline-flex items-center gap-1 rounded-pill bg-forest px-4 py-2 text-xs font-bold text-ivory transition hover:bg-british">
        {cta} <span aria-hidden>→</span>
      </a>
    </section>
  );
}
