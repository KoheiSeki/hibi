import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CaptureSearchForm } from "@/features/capture/capture-search-form";

describe("CaptureSearchForm", () => {
  it("renders a GET search form to /captures", () => {
    const html = renderToStaticMarkup(<CaptureSearchForm defaultQuery="" />);

    expect(html).toContain('role="search"');
    expect(html).toContain('method="get"');
    expect(html).toContain('action="/captures"');
  });

  it("renders the query input limited to 200 characters", () => {
    const html = renderToStaticMarkup(<CaptureSearchForm defaultQuery="" />);

    expect(html).toContain('name="q"');
    expect(html).toContain('maxLength="200"');
    expect(html).toContain('aria-label="記録を検索"');
    expect(html).toContain("検索");
  });

  it("has a search icon button with an accessible name", () => {
    const html = renderToStaticMarkup(<CaptureSearchForm defaultQuery="" />);

    expect(html).toContain("<svg");
    expect(html).toContain('aria-label="検索"');
    expect(html).toContain("rounded-full");
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
  });

  it("does not offer a choice of search method", () => {
    const html = renderToStaticMarkup(<CaptureSearchForm defaultQuery="" />);

    expect(html).not.toContain('type="radio"');
    expect(html).not.toContain('name="mode"');
    expect(html).not.toContain("fieldset");
  });

  it("reflects the current search", () => {
    const html = renderToStaticMarkup(
      <CaptureSearchForm defaultQuery="牛乳" />,
    );

    expect(html).toContain('value="牛乳"');
  });
});
