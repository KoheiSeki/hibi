import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";

import { BackLink } from "@/components/app/back-link";
import { NavRow } from "@/components/app/nav-row";
import { ROUTES } from "@/lib/routes";

/**
 * アカウント画面の中身。画面の枠(ヘッダーとタブバー)は、`app/(app)/layout.tsx` が出す。
 *
 * 左上に設定へ戻るリンク、見出し「アカウント」、本文(ログイン中のアカウント、または
 * エラーの表示)、押せないアカウント削除の行を並べる。ログアウトは、設定の一覧に置く。
 *
 * @param props.children - ログイン中のアカウントの表示、またはエラーの表示。
 */
export function AccountCard({ children }: { children: ReactNode }): ReactNode {
  return (
    <section className="mx-auto w-full max-w-2xl px-5 pb-32 pt-4 sm:px-8">
      <BackLink href={ROUTES.settings} label="設定" />
      <h1 className="mt-6 font-heading text-lg leading-none tracking-[0.04em]">
        アカウント
      </h1>
      <div className="mt-6">{children}</div>
      <div className="mt-8 border-y border-thread">
        <NavRow label="アカウント削除" icon={Trash2} />
      </div>
    </section>
  );
}
