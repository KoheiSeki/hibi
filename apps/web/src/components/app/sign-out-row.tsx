import type { ReactNode } from "react";
import { LogOut } from "lucide-react";

import { signOutAction } from "@/app/(app)/settings/actions";
import { FormSubmitButton } from "@/components/ui/form-submit-button";

/**
 * 設定の一覧の下に置く、ログアウトの行。左にアイコン、文字とともに Ink(設定の一覧の行と同じ)。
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
        className="h-14 w-full justify-start gap-3 px-0 text-[15px] font-normal text-ink hover:bg-transparent"
      >
        <LogOut strokeWidth={1.5} aria-hidden="true" className="size-[22px]" />
        ログアウト
      </FormSubmitButton>
    </form>
  );
}
