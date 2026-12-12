import type { MetadataRoute } from "next";

import { APP_NAME } from "@/lib/app-name";
import { ROUTES } from "@/lib/routes";

/**
 * PWA の manifest。ホーム画面に追加したとき、今日の画面から、枠なしで開く。
 *
 * 色は、manifest が CSS の変数を読めないので、直接書く。値は、globals.css の
 * Field(背景)と Primary(テーマ)と同じ。
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    start_url: ROUTES.today,
    display: "standalone",
    background_color: "#EDF3FB",
    theme_color: "#2860C0",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
