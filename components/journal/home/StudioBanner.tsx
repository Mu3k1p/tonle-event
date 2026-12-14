type Props = {
  title: string; body: string; cta: string; ctaHref: string; secondary: string;
  stats: { value: string; label: string }[]; disciplinesLabel: string; disciplines: string[];
};

export function StudioBanner({ title, body, cta, ctaHref, secondary, stats, disciplinesLabel, disciplines }: Props) {
  return (
    <section className="relative isolate overflow-hidden rounded-[1.5rem] bg-forest px-6 py-10 text-ivory shadow-e3 sm:px-10 sm:py-14">
      <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.07] [background-image:repeating-linear-gradient(115deg,#F5F1E8_0_1px,transparent_1px_28px)]" />
      <div aria-hidden className="absolute -left-20 bottom-0 -z-10 h-64 w-64 rounded-full bg-british blur-3xl" />
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <span className="inline-flex rounded-pill bg-bronze px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">TONLE</span>
          <h2 className="mt-4 max-w-lg text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h2>
          <p className="mt-3 max-w-lg text-sm text-ivory/70">{body}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href={ctaHref} className="rounded-pill bg-ivory px-5 py-2.5 text-sm font-bold text-forest transition hover:bg-white">{cta}</a>
            <a href="/journal/about" className="rounded-pill border border-ivory/30 px-5 py-2.5 text-sm font-semibold text-ivory transition hover:border-ivory/70">{secondary}</a>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-2xl bg-ivory/[0.06] p-4 ring-1 ring-ivory/15">
              <p className="text-3xl font-extrabold">{s.value}</p>
              <p className="mt-1 text-xs text-ivory/60">{s.label}</p>
            </div>
          ))}
          <div className="col-span-2 rounded-2xl bg-ivory/[0.06] p-4 ring-1 ring-ivory/15">
            <p className="text-xs text-ivory/60">{disciplinesLabel}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold">
              {disciplines.map((d, i) => (
                <span key={d} className="inline-flex items-center gap-3">{i > 0 && <span aria-hidden className="text-bronze">·</span>}{d}</span>
              ))}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
