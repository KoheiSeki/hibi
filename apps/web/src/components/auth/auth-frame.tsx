import type { ReactNode } from "react";

import { AppMark } from "@/components/app/app-mark";
import { APP_NAME } from "@/lib/app-name";

/**
 * ログイン前の画面の枠。上から、マーク、名前、キャッチコピー、本文の順に置く。
 *
 * ヘッダーとタブバーは出さない(ログイン前のため)。上の余白は固定して、本文の状態が
 * 変わっても、マークと名前の位置を動かさない。カードと影は使わず、地(Field)の上に
 * 直接置く。
 *
 * @param props.children - キャッチコピーの下に置く本文(フォームなど)。
 */
export function AuthFrame({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="relative left-1/2 -my-16 min-h-svh w-screen -translate-x-1/2 bg-field font-sans text-ink">
      <main className="mx-auto flex w-full max-w-sm flex-col items-center px-6 pb-16 pt-24">
        <AppMark size={60} />
        <p className="mt-4 font-heading text-[30px] leading-none tracking-[0.08em]">
          {APP_NAME}
        </p>
        <p className="mt-3 text-[13px] text-dusk">日常を、ひとことで整理</p>
        <div className="mt-10 w-full">{children}</div>
      </main>
    </div>
  );
}
