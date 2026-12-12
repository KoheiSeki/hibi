import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/captures" }));

import { AppFrame } from "@/components/app/app-frame";
import { CapturePageFrame } from "@/features/capture/capture-page-frame";

describe("AppFrame", () => {
  it("does not use a transform, so the tab bar stays fixed to the screen", () => {
    // transform を持つ要素の中の position: fixed は、画面ではなく、その要素を基準にする
    const html = renderToStaticMarkup(
      <AppFrame>
        <div>child</div>
      </AppFrame>,
    );

    expect(html).not.toContain("translate");
    expect(html).toContain("fixed");
  });

  it("hides the header and the tab bar on wide screens, where the sidebar is", () => {
    const html = renderToStaticMarkup(
      <AppFrame>
        <div>child</div>
      </AppFrame>,
    );

    expect(html).toContain("lg:hidden");
    expect(html).toContain("lg:flex");
    expect(html).toContain("data-sidebar");
  });

  it("gives the tab bar a fixed height the page can stack above", () => {
    const html = renderToStaticMarkup(
      <AppFrame>
        <div>child</div>
      </AppFrame>,
    );

    expect(html).toContain("h-14");
  });
});

describe("CapturePageFrame above the tab bar", () => {
  it("keeps the composer above the tab bar, not under it", () => {
    const html = renderToStaticMarkup(
      <CapturePageFrame
        dateLabel="12月9日 水曜日"
        composer={<div>composer</div>}
        search={<div>search</div>}
      >
        <div>timeline</div>
      </CapturePageFrame>,
    );

    expect(html).toContain("bottom-[calc(3.5rem+env(safe-area-inset-bottom))]");
    // 広い画面には、タブバーが無いので、画面の下端に付く
    expect(html).toContain("lg:bottom-0");
  });
});
