import { describe, expect, it } from "vitest";
import { ROUTES, tabForPath } from "@/lib/routes";

describe("tabForPath", () => {
  it.each([
    [ROUTES.today, "today"],
    [ROUTES.captures, "captures"],
    ["/captures/abc-123", "captures"],
    [ROUTES.views, "views"],
    [ROUTES.settings, "settings"],
    ["/login", null],
    ["/", null],
  ])("maps %s to %s", (path, tab) => {
    expect(tabForPath(path)).toBe(tab);
  });

  it("does not take the today screen for a capture", () => {
    expect(tabForPath(`${ROUTES.today}`)).toBe("today");
  });
});
