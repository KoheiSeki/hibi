import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: requireUserMock }));
vi.mock("@/features/capture/today-section", () => ({
  TodaySection: () => <div>today-rows</div>,
}));

import TodayPage from "@/app/(app)/today/page";

describe("TodayPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the date with its weekday instead of a fixed title", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T03:00:00Z"));
    const html = renderToStaticMarkup(await TodayPage());
    vi.useRealTimers();

    expect(html).toContain("12月9日 水曜日");
    expect(html).not.toContain("今日やること");
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
  });

  it("requires a signed-in user and renders the today section", async () => {
    const html = renderToStaticMarkup(await TodayPage());

    expect(requireUserMock).toHaveBeenCalledOnce();
    expect(html).toContain("today-rows");
  });
});
