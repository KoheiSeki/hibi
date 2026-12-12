import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function name(path: string): string {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")).name;
}

describe("package names", () => {
  it("use the misura scope", () => {
    expect(name("../package.json")).toBe("@misura/web");
    expect(name("../../../packages/api-client/package.json")).toBe(
      "@misura/api-client",
    );
    expect(name("../../../package.json")).toBe("misura");
  });
});
