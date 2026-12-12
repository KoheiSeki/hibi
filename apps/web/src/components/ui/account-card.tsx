import type { ReactNode } from "react";

import { signOutAction } from "@/app/(app)/settings/account/actions";

import { FormSubmitButton } from "./form-submit-button";

/**
 * アカウント画面の中身。画面の枠(ヘッダーとタブバー)は、`app/(app)/layout.tsx` が出す。
 *
 * 枠は、ここでは持たない。持つと、枠の中に、もう 1 つ枠が重なるため。
 *
 * @param props.children - ログイン中のアカウントの情報、またはエラーの表示。
 */
export function AccountCard({ children }: { children: ReactNode }): ReactNode {
  return (
    <section className="grid gap-4 pt-2">
      <h1 className="font-heading text-lg leading-none tracking-[0.04em]">
        アカウント
      </h1>
      <div className="flex flex-col gap-4 text-sm leading-6">{children}</div>
      <form action={signOutAction}>
        <FormSubmitButton
          variant="outline"
          pendingLabel="ログアウト中…"
          className="h-11 rounded-xl border-line bg-leaf text-primary hover:bg-soft"
        >
          ログアウト
        </FormSubmitButton>
      </form>
    </section>
  );
}
