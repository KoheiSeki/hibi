import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);

function token(name: string): string {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`));
  const value = m?.[1];
  if (!value) throw new Error(`token ${name} not found`);
  return value.toUpperCase();
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const x = parseInt(hex.slice(i, i + 2), 16) / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe("design tokens", () => {
  it("defines the decided colors", () => {
    expect(token("field")).toBe("#EDF3FB");
    expect(token("leaf")).toBe("#F8FBFE");
    expect(token("ink")).toBe("#13202F");
    expect(token("dusk")).toBe("#56667C");
    expect(token("thread")).toBe("#D0DFF2");
    expect(token("soft")).toBe("#DCE8F8");
    expect(token("primary")).toBe("#2860C0");
    expect(token("line")).toBe("#7C93B8");
    expect(token("edge")).toBe("#9FB4D3");
  });

  it("keeps the contrast the design relies on", () => {
    expect(contrast(token("ink"), token("field"))).toBeGreaterThanOrEqual(14);
    expect(contrast(token("dusk"), token("field"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#FFFFFF", token("primary"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token("primary"), token("soft"))).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(token("line"), token("leaf"))).toBeGreaterThanOrEqual(3);
  });

  it("points the body at the two typefaces", () => {
    expect(css).toContain("--font-display");
    expect(css).toContain("--font-body");
  });
});
