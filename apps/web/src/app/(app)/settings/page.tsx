import type { ReactNode } from "react";

import { NavRow } from "@/components/app/nav-row";
import { requireUser } from "@/lib/auth/require-user";
import { ROUTES } from "@/lib/routes";

/**
 * 設定の一覧の画面。見出しは置かず(タブで画面の名前が分かる)、1 つの一覧に、
 * 重要な順に 7 つの行を並べる。
 *
 * まだ作っていない 5 つの行(記憶、自動実行、通知、使用量、削除したビュー)は、
 * 薄くして、押せない状態にする。行の位置を、できたあとも動かさないため。
 */
export default async function SettingsPage(): Promise<ReactNode> {
  await requireUser();

  return (
    <section className="mx-auto w-full max-w-2xl px-5 pb-32 pt-4 sm:px-8">
      <div className="divide-y divide-thread">
        <NavRow label="記憶" />
        <NavRow label="自動実行" />
        <NavRow label="通知" />
        <NavRow label="使用量" />
        <NavRow label="削除したビュー" />
        <NavRow label="アカウント" href={ROUTES.account} />
        <NavRow
          label="Misura について"
          value={process.env.NEXT_PUBLIC_APP_VERSION}
          href={ROUTES.about}
        />
      </div>
    </section>
  );
}
