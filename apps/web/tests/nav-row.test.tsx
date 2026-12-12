import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Bell } from "lucide-react";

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

  it("shows a leading icon in the ink color without a frame, like the tabs", () => {
    const html = renderToStaticMarkup(
      <NavRow label="通知" icon={Bell} href="/x" />,
    );

    expect(html).toContain("text-ink");
    expect(html).not.toContain("text-primary");
    expect(html).not.toContain("bg-soft");
    expect(html).not.toContain("rounded-lg");
    expect(html.match(/<svg/g)).toHaveLength(2); // 先頭のアイコンと、右の矢印
  });

  it("keeps the icon on a disabled row, without the chevron", () => {
    const html = renderToStaticMarkup(<NavRow label="通知" icon={Bell} />);

    expect(html).toContain('aria-disabled="true"');
    expect(html.match(/<svg/g)).toHaveLength(1);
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
