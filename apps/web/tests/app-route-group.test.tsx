import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/today" }));

import AppLayout from "@/app/(app)/layout";

describe("(app) layout", () => {
  it("gives every screen in the group the header and the tab bar", () => {
    const html = renderToStaticMarkup(
      <AppLayout>
        <div>child</div>
      </AppLayout>,
    );

    expect(html).toContain("Misura");
    for (const label of ["今日", "記録", "チャット", "ビュー", "設定"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("child");
    // 下のタブバーと、広い画面のサイドバーに、1 つずつ(どちらかは CSS で隠れる)
    expect(html.match(/aria-current="page"/g)).toHaveLength(2);
  });
});
