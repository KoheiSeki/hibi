/**
 * 画面の URL。URL をコードに直接書かず、この定数を読む。
 *
 * 5 つのタブは、それぞれこの定数の 1 つに対応する。URL の構成を変えるときに、
 * 書き換える場所をここ 1 か所にするため。
 */
export const ROUTES = {
  today: "/captures/today",
  captures: "/captures",
  views: "/captures/digest",
  settings: "/account",
  login: "/login",
} as const;

/** 下のタブの識別子。左から、今日、記録、チャット、ビュー、設定の順。 */
export type TabId = "today" | "captures" | "chat" | "views" | "settings";

function isUnder(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * パスから、選ばれているタブを決める。
 *
 * 記録の詳細(`/captures/<id>`)は、記録のタブに入る。一方、今日とビューは、今の URL では
 * 記録の下にあるので、先に判定する。どのタブにも入らない画面(ログインなど)は null。
 *
 * @param pathname - 現在のパス。
 * @returns 選ばれているタブ。どれにも入らなければ `null`。
 */
export function tabForPath(pathname: string): TabId | null {
  if (isUnder(pathname, ROUTES.today)) return "today";
  if (isUnder(pathname, ROUTES.views)) return "views";
  if (isUnder(pathname, ROUTES.settings)) return "settings";
  if (isUnder(pathname, ROUTES.captures)) return "captures";
  return null;
}
