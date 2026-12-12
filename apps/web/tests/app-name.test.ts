import { describe, expect, it } from "vitest";
import { APP_NAME } from "@/lib/app-name";

describe("APP_NAME", () => {
  it("is the product name", () => {
    expect(APP_NAME).toBe("Misura");
  });
});
