import { describe, expect, it } from "vitest";
import { jsonLd } from "@/lib/journal/seo";

describe("jsonLd", () => {
  it("cannot close the script tag it sits in", () => {
    const out = jsonLd({ headline: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).headline).toBe("</script><script>alert(1)</script>");
  });
});
