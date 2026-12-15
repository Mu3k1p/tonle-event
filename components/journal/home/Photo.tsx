import type { Img } from "@/lib/journal/public";
import { CoverImage } from "./CoverImage";

/** A square-cornered photo that eases closer when its story is hovered (see .jn-photo). */
export function Photo({ img, sizes, ratio, eager = false, wipe = false }: { img: Img | null; sizes: string; ratio: string; eager?: boolean; wipe?: boolean }) {
  return (
    <div className={`jn-photo overflow-hidden bg-stone ${ratio} ${wipe ? "jn-wipe" : ""}`}>
      <CoverImage img={img} sizes={sizes} eager={eager} className="h-full w-full" />
    </div>
  );
}
