import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/login/actions", () => ({ signInAction: vi.fn() }));

import LoginPage from "@/app/login/page";

describe("LoginPage", () => {
  it("shows the brand block and the sign-in form without a heading", async () => {
    const html = renderToStaticMarkup(
      await LoginPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).toContain("Misura");
    expect(html).toContain("日常を、ひとことで整理");
    expect(html).toContain('name="email"');
    expect(html).toContain('name="password"');
    expect(html).not.toContain("<h1");
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
  });

  it("shows the error with an icon and keeps the row's height without one", async () => {
    const withError = renderToStaticMarkup(
      await LoginPage({
        searchParams: Promise.resolve({ error: "invalid-credentials" }),
      }),
    );
    const without = renderToStaticMarkup(
      await LoginPage({ searchParams: Promise.resolve({}) }),
    );

    expect(withError).toContain('role="alert"');
    expect(withError).toContain("正しくありません");
    expect(without).not.toContain('role="alert"');
    // 位置が動かないよう、エラーの行は、いつも同じ高さを確保する
    expect(withError).toContain("min-h-12");
    expect(without).toContain("min-h-12");
  });
});
