import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function pngSize(path: string): [number, number] {
  const buf = readFileSync(new URL(path, import.meta.url));
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

describe("app icons", () => {
  it.each([
    ["../public/icons/icon-192.png", 192],
    ["../public/icons/icon-512.png", 512],
    ["../public/icons/icon-maskable-512.png", 512],
    ["../src/app/apple-icon.png", 180],
  ])("%s is %i px square", (path, size) => {
    expect(pngSize(path)).toEqual([size, size]);
  });

  it("draws the master icon with eleven ticks on a primary square", () => {
    const svg = readFileSync(
      new URL("../assets/app-icon.svg", import.meta.url),
      "utf8",
    );

    expect(svg.match(/<line /g)).toHaveLength(11);
    expect(svg).toContain('fill="#2860C0"');
    expect(svg).not.toContain("rx=");
  });

  it("keeps the maskable art inside the safe zone", () => {
    const svg = readFileSync(
      new URL("../assets/app-icon-maskable.svg", import.meta.url),
      "utf8",
    );

    // 図を、中心から 0.8 倍に縮める。外側の端(半径 48)が、半径 40 以内に収まる
    expect(svg).toContain(
      'transform="translate(50 50) scale(0.8) translate(-50 -50)"',
    );
  });

  it("serves the same figure as the favicon", () => {
    const master = readFileSync(
      new URL("../assets/app-icon.svg", import.meta.url),
      "utf8",
    );
    const favicon = readFileSync(
      new URL("../src/app/icon.svg", import.meta.url),
      "utf8",
    );

    expect(favicon).toBe(master);
  });
});
