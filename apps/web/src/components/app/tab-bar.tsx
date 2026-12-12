"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  MessageCircle,
  Pencil,
  SlidersHorizontal,
  Sun,
  type LucideIcon,
} from "lucide-react";

import { ROUTES, tabForPath, type TabId } from "@/lib/routes";

type TabDefinition = {
  id: TabId;
  label: string;
  Icon: LucideIcon;
  href: string | null;
};

// チャットは、まだ作っていないので href を持たない(非活性)
const TABS: readonly TabDefinition[] = [
  { id: "today", label: "今日", Icon: Sun, href: ROUTES.today },
  { id: "captures", label: "記録", Icon: Pencil, href: ROUTES.captures },
  { id: "chat", label: "チャット", Icon: MessageCircle, href: null },
  { id: "views", label: "ビュー", Icon: LayoutGrid, href: ROUTES.views },
  {
    id: "settings",
    label: "設定",
    Icon: SlidersHorizontal,
    href: ROUTES.settings,
  },
];

const TAB_CLASS =
  "flex flex-1 flex-col items-center gap-1 py-2 text-[10.5px] leading-none";

/**
 * 下のタブバーの見た目。5 つのタブを、今日、記録、チャット、ビュー、設定の順に出す。
 *
 * 現在のタブは `aria-current="page"` を付け、Primary の太字にする。未実装のタブは、
 * リンクにせず、`aria-disabled="true"` の要素にする(Tab キーで止まらない)。
 *
 * @param props.current - 選ばれているタブ。どれにも入らない画面は `null`。
 */
export function TabBarView({ current }: { current: TabId | null }): ReactNode {
  return (
    <nav
      aria-label="メイン"
      className="fixed inset-x-0 bottom-0 z-30 bg-field pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex h-14 w-full max-w-2xl">
        {TABS.map(({ id, label, Icon, href }) => {
          const icon = <Icon size={22} strokeWidth={1.5} aria-hidden="true" />;
          if (href === null) {
            return (
              <li key={id} className="flex flex-1">
                <span
                  aria-disabled="true"
                  className={`${TAB_CLASS} text-dusk opacity-50`}
                >
                  {icon}
                  {label}
                </span>
              </li>
            );
          }
          const isCurrent = id === current;
          return (
            <li key={id} className="flex flex-1">
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={`${TAB_CLASS} no-underline outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isCurrent ? "font-bold text-primary" : "text-dusk"
                }`}
              >
                {icon}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * 下のタブバー。今のパスから、選ばれているタブを決めて、`TabBarView` に渡す。
 */
export function TabBar(): ReactNode {
  return <TabBarView current={tabForPath(usePathname())} />;
}
