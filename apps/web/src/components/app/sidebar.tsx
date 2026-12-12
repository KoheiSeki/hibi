import type { ReactNode } from "react";
import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

import type { TabId } from "@/lib/routes";
import { APP_NAME } from "@/lib/app-name";
import { ROUTES } from "@/lib/routes";

import { AppMark } from "./app-mark";
import { TABS } from "./tabs";

type SidebarViewProps = {
  current: TabId | null;
  collapsed: boolean;
  onToggle: () => void;
};

const ITEM_CLASS =
  "flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] no-underline outline-none";

/**
 * 広い画面(1024px 以上)で、左に出すサイドバー。5 つのタブを縦に並べる。
 *
 * 下のタブバーと同じ並び、同じ行き先、同じ決まり(現在のタブに `aria-current`、未実装の
 * チャットは非活性)を使う。選ばれているタブは、囲まず、青と太字だけで示す。上に、マークと名前、開閉のボタンを置く。閉じると、アイコン
 * だけの細い帯になる。そのときも、名前はスクリーンリーダーに読ませる(`sr-only`)。
 *
 * @param props.current - 選ばれているタブ。
 * @param props.collapsed - 閉じているか。
 * @param props.onToggle - 開閉のボタンを押したとき。
 */
export function SidebarView({
  current,
  collapsed,
  onToggle,
}: SidebarViewProps): ReactNode {
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-30 hidden flex-col gap-4 bg-field px-3 py-3 lg:flex ${
        collapsed ? "w-16" : "w-60"
      }`}
    >
      <div
        className={`flex h-11 items-center ${collapsed ? "justify-center" : "justify-between pl-1"}`}
      >
        {collapsed ? null : (
          <Link
            href={ROUTES.today}
            className="flex items-center gap-[9px] text-ink no-underline outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-primary"
          >
            <AppMark />
            <span className="font-heading text-[21px] leading-none tracking-[0.08em]">
              {APP_NAME}
            </span>
          </Link>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "サイドバーを開く" : "サイドバーを閉じる"}
          aria-expanded={!collapsed}
          className="grid size-9 place-items-center rounded-lg text-dusk outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ToggleIcon size={20} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <nav aria-label="メイン">
        <ul className="grid gap-1">
          {TABS.map(({ id, label, Icon, href }) => {
            const icon = (
              <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
            );
            const text = (
              <span className={collapsed ? "sr-only" : undefined}>{label}</span>
            );
            if (href === null) {
              return (
                <li key={id}>
                  <span
                    aria-disabled="true"
                    className={`${ITEM_CLASS} text-dusk opacity-50`}
                  >
                    {icon}
                    {text}
                  </span>
                </li>
              );
            }
            const isCurrent = id === current;
            return (
              <li key={id}>
                <Link
                  href={href}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`${ITEM_CLASS} focus-visible:ring-2 focus-visible:ring-primary ${
                    isCurrent
                      ? "font-bold text-primary"
                      : "text-ink hover:text-primary"
                  }`}
                >
                  {icon}
                  {text}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
