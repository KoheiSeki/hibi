import {
  LayoutGrid,
  MessageCircle,
  Pencil,
  SlidersHorizontal,
  Sun,
  type LucideIcon,
} from "lucide-react";

import { ROUTES, type TabId } from "@/lib/routes";

export type TabDefinition = {
  id: TabId;
  label: string;
  Icon: LucideIcon;
  /** 移動先。まだ作っていないタブは `null`(非活性)。 */
  href: string | null;
};

/**
 * 5 つのタブの定義。下のタブバーと、広い画面のサイドバーが、同じ並びと同じ行き先を使う。
 *
 * 2 か所に別々に書くと、タブを足したときに、片方だけ直し忘れるため。チャットは、
 * まだ作っていないので `href` を持たない。
 */
export const TABS: readonly TabDefinition[] = [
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
