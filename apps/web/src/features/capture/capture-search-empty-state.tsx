import type { ReactNode } from "react";

/**
 * 検索結果が 0 件のときの表示。「『釣り』に合う記録なし」の 1 行だけを置く。
 *
 * ほかの検索への誘導は置かない(体言止めで、事実だけを伝える)。
 *
 * @param props.query - 検索した語。
 */
export function CaptureSearchEmptyState({
  query,
}: {
  query: string;
}): ReactNode {
  return (
    <div className="flex min-h-40 items-center px-2">
      <p className="text-[15px] text-dusk">『{query}』に合う記録なし</p>
    </div>
  );
}
