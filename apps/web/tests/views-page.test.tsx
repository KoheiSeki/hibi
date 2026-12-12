import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, listDigestReportsMock, redirectMock } = vi.hoisted(
  () => ({
    requireUserMock: vi.fn(),
    listDigestReportsMock: vi.fn(),
    redirectMock: vi.fn(),
  }),
);

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: requireUserMock }));
vi.mock("@/lib/api/digest", () => ({
  listDigestReportsFromApi: listDigestReportsMock,
}));

import ViewsPage from "@/app/(app)/views/page";

const readyDaily = {
  id: "report-1",
  kind: "daily",
  status: "ready",
  periodStart: "2026-12-09",
  timezone: "Asia/Tokyo",
  contentVersion: "v1",
  content: null,
};

describe("ViewsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-09T03:00:00Z"));
  });

  it("requires a signed-in user and has no heading", async () => {
    listDigestReportsMock.mockResolvedValue({ ok: true, data: [] });

    const html = renderToStaticMarkup(await ViewsPage());

    expect(requireUserMock).toHaveBeenCalledOnce();
    expect(html).not.toContain("<h1");
  });

  it("links the digest and says when it was updated", async () => {
    listDigestReportsMock.mockResolvedValue({ ok: true, data: [readyDaily] });

    const html = renderToStaticMarkup(await ViewsPage());

    expect(html).toContain('href="/views/digest"');
    expect(html).toContain("ダイジェスト");
    expect(html).toContain("今朝 7:00 更新");
  });

  it("dates an older digest and tells when the first one comes", async () => {
    listDigestReportsMock.mockResolvedValue({
      ok: true,
      data: [{ ...readyDaily, periodStart: "2026-12-07" }],
    });
    const older = renderToStaticMarkup(await ViewsPage());
    listDigestReportsMock.mockResolvedValue({ ok: true, data: [] });
    const none = renderToStaticMarkup(await ViewsPage());

    expect(older).toContain("12月7日 7:00 更新");
    expect(none).toContain("明日の朝 7:00 から");
  });

  it("disables the news view and the new-view row until the chat exists", async () => {
    listDigestReportsMock.mockResolvedValue({ ok: true, data: [] });

    const html = renderToStaticMarkup(await ViewsPage());

    expect(html).toContain("ニュース");
    expect(html).toContain("興味を足すと、届く");
    expect(html).toContain("新しいビューを作る");
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(2);
  });

  it("keeps the list when the digest cannot be read", async () => {
    listDigestReportsMock.mockResolvedValue({
      ok: false,
      error: { kind: "network", message: "fetch failed" },
    });

    const html = renderToStaticMarkup(await ViewsPage());

    expect(html).toContain('href="/views/digest"');
    expect(html).not.toContain("明日の朝");
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("sends an unauthenticated user to the login", async () => {
    listDigestReportsMock.mockResolvedValue({
      ok: false,
      error: {
        kind: "unauthenticated",
        message: "Authentication is required.",
      },
    });
    redirectMock.mockImplementation(() => {
      throw new Error("NEXT_REDIRECT");
    });

    await expect(ViewsPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirectMock).toHaveBeenCalledWith("/login");
  });

  it("uses the theme colors only", async () => {
    listDigestReportsMock.mockResolvedValue({ ok: true, data: [] });

    expect(renderToStaticMarkup(await ViewsPage())).not.toMatch(
      /#[0-9a-fA-F]{6}/,
    );
  });
});
