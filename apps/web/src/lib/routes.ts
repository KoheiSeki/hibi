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
