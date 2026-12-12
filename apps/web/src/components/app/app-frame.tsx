import type { ReactNode } from "react";

import { AppHeader } from "./app-header";
import { TabBar } from "./tab-bar";

/**
 * 画面の枠。上にヘッダー、下にタブバーを置き、その間に本文を入れる。
 *
 * ルートの `<main>` の余白と幅の外へ広げて、地(Field)を画面いっぱいに敷く。広げるのに
 * `transform` は使わない。`transform` を持つ要素の中の `position: fixed` は、画面ではなく
 * その要素を基準にするため、タブバーが画面の下に貼り付かなくなる。本文の下には、
 * 固定のタブバーに隠れない分の余白を空ける。
 *
 * @param props.children - 本文。
 */
export function AppFrame({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="relative left-1/2 -my-16 -ml-[50vw] min-h-svh w-screen bg-field font-sans text-ink">
      <AppHeader />
      <div className="pb-24">{children}</div>
      <TabBar />
    </div>
  );
}
