import { parseCaptureSearchParams } from "@/features/capture/capture-search-params";
import { describe, expect, it } from "vitest";

describe("parseCaptureSearchParams", () => {
  it("returns only the trimmed query", () => {
    expect(parseCaptureSearchParams({ q: "  牛乳 " })).toEqual({ q: "牛乳" });
  });

  it("ignores a mode left in an old link", () => {
    expect(parseCaptureSearchParams({ q: "ミルク", mode: "semantic" })).toEqual(
      { q: "ミルク" },
    );
    expect(parseCaptureSearchParams({ q: "牛乳", mode: "bogus" })).toEqual({
      q: "牛乳",
    });
  });

  it("returns null when q is missing or blank", () => {
    expect(parseCaptureSearchParams({})).toBeNull();
    expect(parseCaptureSearchParams({ q: "   " })).toBeNull();
  });

  it("accepts exactly 200 characters and rejects 201", () => {
    expect(parseCaptureSearchParams({ q: "あ".repeat(200) })).not.toBeNull();
    expect(parseCaptureSearchParams({ q: "あ".repeat(201) })).toBeNull();
  });

  it("uses the first value when a parameter is repeated", () => {
    expect(parseCaptureSearchParams({ q: ["牛乳", "記事"] })).toEqual({
      q: "牛乳",
    });
  });
});
