import type { ReactNode } from "react";

import { AppShell } from "./app-shell";

/**
 * 画面の枠。地(Field)を画面いっぱいに敷き、`AppShell` に、ヘッダー、タブバー、
 * サイドバーを任せる。
 *
 * ルートの `<main>` の余白と幅の外へ広げる。広げるのに `transform` は使わない。
 * `transform` を持つ要素の中の `position: fixed` は、画面ではなく、その要素を基準にするため、
 * タブバーとサイドバーが、画面に貼り付かなくなる。
 *
 * @param props.children - 本文。
 */
export function AppFrame({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="relative left-1/2 -my-16 -ml-[50vw] min-h-svh w-screen bg-field font-sans text-ink">
      <AppShell>{children}</AppShell>
    </div>
  );
}
