import type { Img } from "@/lib/journal/public";

// Plain <img> with the renditions as srcset: Supabase serves them, so no image proxy is needed.
export function CoverImage({ img, sizes, className = "", eager = false }: { img: Img | null; sizes: string; className?: string; eager?: boolean }) {
  if (!img) return <div aria-hidden className={`bg-gradient-to-br from-forest via-british to-bronze ${className}`} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={img.thumb}
      srcSet={img.srcset}
      sizes={sizes}
      width={img.width}
      height={img.height}
      alt={img.alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
      className={`object-cover ${className}`}
    />
  );
}
