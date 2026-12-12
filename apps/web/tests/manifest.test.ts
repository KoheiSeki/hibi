import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { ROUTES } from "@/lib/routes";

describe("manifest", () => {
  it("names the app and starts on the today screen", () => {
    const result = manifest();

    expect(result.name).toBe("Misura");
    expect(result.short_name).toBe("Misura");
    expect(result.start_url).toBe(ROUTES.today);
    expect(result.display).toBe("standalone");
  });

  it("offers the plain and the maskable icons", () => {
    const icons = manifest().icons ?? [];

    expect(icons.some((icon) => icon.sizes === "192x192")).toBe(true);
    expect(icons.some((icon) => icon.sizes === "512x512")).toBe(true);
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  });

  it("uses the primary color as the theme color", () => {
    expect(manifest().theme_color).toBe("#2860C0");
  });
});
