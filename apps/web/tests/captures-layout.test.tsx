import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/captures" }));

import CapturesLayout from "@/app/captures/layout";

describe("CapturesLayout", () => {
  it("shows the product name in the header and the five tabs", () => {
    const html = renderToStaticMarkup(
      <CapturesLayout>
        <div>child</div>
      </CapturesLayout>,
    );

    expect(html).toContain("Misura");
    for (const label of ["今日", "記録", "チャット", "ビュー", "設定"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("child");
  });

  it("marks the captures tab as the current one", () => {
    const html = renderToStaticMarkup(
      <CapturesLayout>
        <div>child</div>
      </CapturesLayout>,
    );

    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>.*?記録/);
  });

  it("no longer shows the old header links", () => {
    const html = renderToStaticMarkup(
      <CapturesLayout>
        <div>child</div>
      </CapturesLayout>,
    );

    expect(html).not.toContain("ダイジェスト");
    expect(html).not.toContain("アカウント");
  });
});
