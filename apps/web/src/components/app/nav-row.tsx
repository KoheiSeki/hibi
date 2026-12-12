import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

type NavRowProps = {
  label: string;
  sub?: string;
  value?: string;
  href?: string;
  icon?: LucideIcon;
};

const ROW_CLASS = "flex min-h-14 items-center justify-between gap-3 py-3";

function RowStart({
  label,
  sub,
  icon: Icon,
}: Pick<NavRowProps, "label" | "sub" | "icon">) {
  return (
    <span className="flex items-center gap-3">
      {Icon ? (
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-lg bg-soft text-primary"
        >
          <Icon size={20} strokeWidth={1.5} />
        </span>
      ) : null}
      <span className="grid gap-0.5">
        <span className="text-[15px] text-ink">{label}</span>
        {sub ? <span className="text-[13px] text-dusk">{sub}</span> : null}
      </span>
    </span>
  );
}

/**
 * 設定などの一覧の 1 行。左にアイコン、名前と補足、右に値と `chevron-right`。
 *
 * アイコンは、薄い面(Soft)の角丸の四角に、Primary の線画で置く。一覧が殺風景にならず、
 * 項目を目で探しやすくなる。
 *
 * `href` が無い行は、まだ使えない項目として、薄く(不透明度 .5)し、矢印を隠し、
 * リンクにしない。`aria-disabled` で、スクリーンリーダーに無効と伝える。
 * キーボードの Tab の対象にもならない(フォーカスできる要素を、置かないため)。
 *
 * @param props.label - 項目の名前。
 * @param props.sub - 名前の下の補足。体言止めで書く。
 * @param props.value - 右に出す値。
 * @param props.href - 移動先。無ければ、非活性の行になる。
 * @param props.icon - 左に置く Lucide のアイコン。
 */
export function NavRow({
  label,
  sub,
  value,
  href,
  icon,
}: NavRowProps): ReactNode {
  if (!href) {
    return (
      <div aria-disabled="true" className={`${ROW_CLASS} opacity-50`}>
        <RowStart label={label} sub={sub} icon={icon} />
        {value ? <span className="text-[13px] text-dusk">{value}</span> : null}
      </div>
    );
  }

  return (
    <Link href={href} className={`${ROW_CLASS} text-ink no-underline`}>
      <RowStart label={label} sub={sub} icon={icon} />
      <span className="flex items-center gap-1 text-dusk">
        {value ? <span className="text-[13px]">{value}</span> : null}
        <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
      </span>
    </Link>
  );
}
