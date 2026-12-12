import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock } = vi.hoisted(() => ({ requireUserMock: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: requireUserMock }));

import AboutPage from "@/app/(app)/settings/about/page";

describe("AboutPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "0.1.0");
  });

  it("shows the mark, the name, the version and the catchphrase", async () => {
    const html = renderToStaticMarkup(await AboutPage());

    expect(html).toContain('width="64"');
    expect(html).toContain("Misura");
    expect(html).toContain("0.1.0");
    expect(html).toContain("日常を、ひとことで整理");
    expect(html).toContain('href="/settings"');
  });

  it("lists five rows, all disabled for now", async () => {
    const html = renderToStaticMarkup(await AboutPage());

    for (const label of [
      "更新の履歴",
      "利用規約",
      "プライバシーポリシー",
      "ライセンス",
      "お問い合わせ",
    ]) {
      expect(html).toContain(label);
    }
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(5);
    expect(html).not.toContain("bg-soft");
    expect(html.match(/<svg/g)?.length).toBeGreaterThanOrEqual(6);
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
  });
});
