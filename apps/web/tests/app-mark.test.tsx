import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppMark } from "@/components/app/app-mark";

describe("AppMark", () => {
  it("draws eleven ticks and a center dot", () => {
    const html = renderToStaticMarkup(<AppMark />);

    expect(html.match(/<line /g)).toHaveLength(11);
    expect(html.match(/<circle /g)).toHaveLength(1);
    expect(html).toContain('viewBox="0 0 100 100"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("<rect");
  });

  it("defaults to 28px and accepts a size", () => {
    expect(renderToStaticMarkup(<AppMark />)).toContain('width="28"');
    expect(renderToStaticMarkup(<AppMark size={40} />)).toContain('width="40"');
  });

  it("is drawn in the primary color, not a hard-coded one", () => {
    const html = renderToStaticMarkup(<AppMark />);

    expect(html).toContain("var(--color-primary)");
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
  });
});
