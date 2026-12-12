import type { ReactNode } from "react";
import { LogOut } from "lucide-react";

import { signOutAction } from "@/app/(app)/settings/actions";
import { FormSubmitButton } from "@/components/ui/form-submit-button";

/**
 * 設定の一覧の下に置く、ログアウトの行。左にアイコン、文字は Primary。
 *
 * 一覧の項目(画面へ移る行)とは違い、押すとその場で、このブラウザのログインを終える。
 * そのため、一覧と離して、フォームの行として置く。送信中は、文字を替えて、2 度押せなくする。
 */
export function SignOutRow(): ReactNode {
  return (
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
  );
}
