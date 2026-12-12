import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NavRow } from "@/components/app/nav-row";

describe("NavRow", () => {
  it("renders a link row with the label, the value and a chevron", () => {
    const html = renderToStaticMarkup(
      <NavRow label="アカウント" value="Google" href="/settings/account" />,
    );

    expect(html).toContain('href="/settings/account"');
    expect(html).toContain("<a ");
    expect(html).toContain("アカウント");
    expect(html).toContain("Google");
    expect(html).toContain("<svg");
    expect(html).not.toContain("aria-disabled");
  });

  it("renders a disabled row without a link, a chevron or focus", () => {
    const html = renderToStaticMarkup(
      <NavRow label="削除したビュー" sub="なし" />,
    );

    expect(html).not.toContain("<a ");
    expect(html).not.toContain("href");
    expect(html).not.toContain("tabindex");
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain("opacity-50");
    expect(html).toContain("削除したビュー");
    expect(html).toContain("なし");
    expect(html).not.toContain("<svg");
  });
});
