import type { ReactNode } from "react";
import { LogOut, Trash2 } from "lucide-react";

import { signOutAction } from "@/app/(app)/settings/account/actions";
import { BackLink } from "@/components/app/back-link";
import { NavRow } from "@/components/app/nav-row";
import { ROUTES } from "@/lib/routes";

import { FormSubmitButton } from "./form-submit-button";

/**
 * アカウント画面の中身。画面の枠(ヘッダーとタブバー)は、`app/(app)/layout.tsx` が出す。
 *
 * 左上に設定へ戻るリンク、見出し「アカウント」、本文(ログイン中のアカウント、または
 * エラーの表示)、ログアウト、押せないアカウント削除の行を並べる。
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
      <div className="mt-8 divide-y divide-thread border-y border-thread">
        <form action={signOutAction}>
          <FormSubmitButton
            variant="ghost"
            pendingLabel="ログアウト中…"
            className="h-14 w-full justify-start gap-3 px-0 text-[15px] font-normal text-primary hover:bg-transparent"
          >
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-lg bg-soft"
            >
              <LogOut size={20} strokeWidth={1.5} />
            </span>
            ログアウト
          </FormSubmitButton>
        </form>
        <NavRow label="アカウント削除" icon={Trash2} />
      </div>
    </section>
  );
}
