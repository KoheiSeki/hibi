import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Shippori_Mincho: () => ({ variable: "font-display" }),
  Noto_Sans_JP: () => ({ variable: "font-body" }),
}));
vi.mock("@/app/globals.css", () => ({}));

import { metadata } from "@/app/layout";
import { APP_NAME } from "@/lib/app-name";

describe("root layout metadata", () => {
  it("uses the product name as the page title", () => {
    expect(metadata.title).toBe(APP_NAME);
  });
});
