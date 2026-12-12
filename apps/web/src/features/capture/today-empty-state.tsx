import type { ReactNode } from "react";

/**
 * やることが無いときの表示。説明は書かず、体言止めに近い 1 行だけを置く。
 *
 * 件数の行と、見出しは出さない(空の見出しを並べると、何も無いことが目立つため)。
 */
export function TodayEmptyState(): ReactNode {
  return (
    <div className="flex min-h-40 items-center px-2">
      <div className="grid grid-cols-[1.15rem_minmax(0,1fr)] items-center gap-3">
        <span
          aria-hidden="true"
          className="size-2.5 justify-self-center rounded-full bg-primary ring-4 ring-field"
        />
        <p className="text-[15px] text-dusk">
          記録すると、やることが、ここに並ぶ
        </p>
      </div>
    </div>
  );
}
