// アプリのアイコンの SVG(apps/web/assets)から、PNG を書き出す。
//
// 書き出した PNG は commit する。ビルドのたびには作らない(ビルドに、描画の道具を
// 要らなくするため)。SVG を変えたときだけ、`pnpm icons` で作り直す。
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";

const root = fileURLToPath(new URL("../apps/web/", import.meta.url));

const targets = [
  ["assets/app-icon.svg", "public/icons/icon-192.png", 192],
  ["assets/app-icon.svg", "public/icons/icon-512.png", 512],
  ["assets/app-icon-maskable.svg", "public/icons/icon-maskable-512.png", 512],
  ["assets/app-icon.svg", "src/app/apple-icon.png", 180],
];

for (const [source, output, size] of targets) {
  const svg = readFileSync(`${root}${source}`, "utf8");
  const png = new Resvg(svg, { fitTo: { mode: "width", value: size } })
    .render()
    .asPng();
  writeFileSync(`${root}${output}`, png);
  console.log(`${output} (${size}px)`);
}
