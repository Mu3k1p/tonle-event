import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JournalFooter } from "@/components/journal/JournalFooter";
import { HomeEmpty } from "@/components/journal/HomeEmpty";

describe("journal skeleton", () => {
  it("shows the empty homepage in Khmer by default", () => {
    const html = renderToStaticMarkup(<HomeEmpty lang="km" />);
    expect(html).toContain("អត្ថបទដំបូងនឹងមកដល់ឆាប់ៗនេះ");
  });

  it("shows the empty homepage in English", () => {
    const html = renderToStaticMarkup(<HomeEmpty lang="en" />);
    expect(html).toContain("First stories coming soon");
  });

  it("carries the Tonle Technologies footer line", () => {
    const html = renderToStaticMarkup(<JournalFooter lang="km" categories={[]} settings={null} />);
    expect(html).toContain("Powered by Tonle Technologies");
  });
});
