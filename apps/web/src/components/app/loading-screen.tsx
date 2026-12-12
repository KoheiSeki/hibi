import type { ReactNode } from "react";

import { AppMark } from "./app-mark";

/**
 * 画面全体が読み込み中のときの表示。本文の領域の中央に、動くマークと「読み込み中」を置く。
 *
 * 濃い 1 本の目盛りが渡る動き(`AppMark` の `loading`)で、待つ時間が長くても、動いて
 * いることが分かるようにする。文は体言止めで、「…」は付けない。動きを減らす設定の
 * ときは、止まったマークだけが出る。
 */
export function LoadingScreen(): ReactNode {
  return (
    <div
      role="status"
      aria-busy="true"
      className="grid min-h-[60svh] place-items-center"
    >
      <div className="grid justify-items-center gap-3">
        <AppMark size={72} loading />
        <span className="text-[13px] text-dusk">読み込み中</span>
      </div>
    </div>
  );
}
