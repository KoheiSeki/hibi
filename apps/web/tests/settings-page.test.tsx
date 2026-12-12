import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock } = vi.hoisted(() => ({ requireUserMock: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: requireUserMock }));

import SettingsPage from "@/app/(app)/settings/page";

describe("SettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "0.1.0");
  });

  it("requires a signed-in user", async () => {
    renderToStaticMarkup(await SettingsPage());

    expect(requireUserMock).toHaveBeenCalledOnce();
  });

  it("lists the seven rows in order of importance, with no heading", async () => {
    const html = renderToStaticMarkup(await SettingsPage());
    const labels = [
      "記憶",
      "自動実行",
      "通知",
      "使用量",
      "削除したビュー",
      "アカウント",
      "Misura について",
    ];
    const positions = labels.map((label) => html.indexOf(label));

    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(html).not.toContain("<h1");
  });

  it("links only the account and about rows and disables the other five", async () => {
    const html = renderToStaticMarkup(await SettingsPage());

    expect(html.match(/aria-disabled="true"/g)).toHaveLength(5);
    expect(html).toContain('href="/settings/account"');
    expect(html).toContain('href="/settings/about"');
    expect(html).toContain("0.1.0");
  });

  it("gives every row a leading icon so the list does not look bare", async () => {
    const html = renderToStaticMarkup(await SettingsPage());

    // 7 つのアイコンと、リンクの行 2 つの右の矢印
    expect(html.match(/<svg/g)?.length).toBeGreaterThanOrEqual(9);
    // 外ぶち(薄い面の四角)は付けない。アイコンは、タブと同じ黒(Ink)で、青は使わない
    expect(html).not.toContain("bg-soft");
    expect(html).not.toContain("text-primary");
  });

  it("puts the logout below the list as a form with an icon", async () => {
    const html = renderToStaticMarkup(await SettingsPage());

    expect(html).toContain("ログアウト");
    expect(html).toContain("<form");
    expect(html.indexOf("ログアウト")).toBeGreaterThan(
      html.indexOf("Misura について"),
    );
    // ログアウトは、押せる。非活性の 5 行に、数えない
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(5);
  });

  it("uses the theme colors only", async () => {
    const html = renderToStaticMarkup(await SettingsPage());

    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
  });
});
