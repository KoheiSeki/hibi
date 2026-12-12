import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/account" }));

import AccountLayout from "@/app/account/layout";

describe("AccountLayout", () => {
  it("gives the account screen the same header and tab bar", () => {
    const html = renderToStaticMarkup(
      <AccountLayout>
        <div>child</div>
      </AccountLayout>,
    );

    expect(html).toContain("Misura");
    for (const label of ["今日", "記録", "チャット", "ビュー", "設定"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("child");
  });

  it("marks the settings tab as the current one", () => {
    const html = renderToStaticMarkup(
      <AccountLayout>
        <div>child</div>
      </AccountLayout>,
    );

    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>.*?設定/);
  });
});
