import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SidebarView } from "@/components/app/sidebar";
import { ROUTES } from "@/lib/routes";

describe("SidebarView", () => {
  it("lists the five tabs vertically with the mark and the name", () => {
    const html = renderToStaticMarkup(
      <SidebarView current="captures" collapsed={false} onToggle={() => {}} />,
    );
    const labels = ["今日", "記録", "チャット", "ビュー", "設定"];
    const positions = labels.map((label) => html.indexOf(label));

    expect(html).toContain("Misura");
    expect(html).toContain("<svg");
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("marks the current tab and disables chat like the tab bar", () => {
    const html = renderToStaticMarkup(
      <SidebarView current="captures" collapsed={false} onToggle={() => {}} />,
    );

    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
    expect(html).toContain(`href="${ROUTES.captures}"`);
    const disabled = html.match(/<[^>]*aria-disabled="true"[^>]*>/)?.[0] ?? "";
    expect(disabled).not.toContain("href");
  });

  it("shows the current tab in the primary color and bold, without a frame", () => {
    const html = renderToStaticMarkup(
      <SidebarView current="captures" collapsed={false} onToggle={() => {}} />,
    );
    const current = html.match(/<a[^>]*aria-current="page"[^>]*>/)?.[0] ?? "";

    expect(current).toContain("text-primary");
    expect(current).toContain("font-bold");
    expect(html).not.toContain("bg-soft");
  });

  it("has a toggle that says what it will do", () => {
    const open = renderToStaticMarkup(
      <SidebarView current="today" collapsed={false} onToggle={() => {}} />,
    );
    const closed = renderToStaticMarkup(
      <SidebarView current="today" collapsed onToggle={() => {}} />,
    );

    expect(open).toContain('aria-label="サイドバーを閉じる"');
    expect(open).toContain('aria-expanded="true"');
    expect(closed).toContain('aria-label="サイドバーを開く"');
    expect(closed).toContain('aria-expanded="false"');
  });

  it("keeps the labels for screen readers when collapsed to icons", () => {
    const html = renderToStaticMarkup(
      <SidebarView current="today" collapsed onToggle={() => {}} />,
    );

    expect(html).toContain("sr-only");
    expect(html).toContain("今日");
    expect(html).not.toContain("w-60");
  });

  it("shows only on wide screens", () => {
    const html = renderToStaticMarkup(
      <SidebarView current="today" collapsed={false} onToggle={() => {}} />,
    );

    expect(html).toContain("hidden");
    expect(html).toContain("lg:flex");
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
  });
});
