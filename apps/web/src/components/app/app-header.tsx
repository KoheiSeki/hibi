import type { ReactNode } from "react";
import Link from "next/link";

import { APP_NAME } from "@/lib/app-name";
import { ROUTES } from "@/lib/routes";

import { AppMark } from "./app-mark";

/**
 * 画面の上のヘッダー。マークと名前を並べ、全体を今日の画面へのリンクにする。
 *
 * 罫線は引かず、本体と同じ地(Field)に置く。ヘッダーを本体と一体に見せるため。
 */
export function AppHeader(): ReactNode {
  return (
    <header className="sticky top-0 z-30 bg-field lg:hidden">
      <div className="mx-auto flex h-14 w-full max-w-2xl items-center px-5 sm:px-8">
        <Link
          href={ROUTES.today}
          className="flex items-center gap-[9px] text-ink no-underline outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-primary"
        >
          <AppMark />
          <span className="font-heading text-[21px] leading-none tracking-[0.08em]">
            {APP_NAME}
          </span>
        </Link>
      </div>
    </header>
  );
}
