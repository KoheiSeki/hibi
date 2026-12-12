import type { ReactNode } from "react";
import { FileText, History, Mail, Scale, ShieldCheck } from "lucide-react";

import { AppMark } from "@/components/app/app-mark";
import { BackLink } from "@/components/app/back-link";
import { NavRow } from "@/components/app/nav-row";
import { APP_NAME } from "@/lib/app-name";
import { requireUser } from "@/lib/auth/require-user";
import { ROUTES } from "@/lib/routes";

/**
 * Misura について。マーク、名前、バージョン、キャッチコピーと、案内の行を出す。
 *
 * 更新の履歴、利用規約、プライバシーポリシー、ライセンス、お問い合わせは、まだ中身が
 * 無いので、押せない行にする。
 */
export default async function AboutPage(): Promise<ReactNode> {
  await requireUser();

  return (
    <section className="mx-auto w-full max-w-2xl px-5 pb-32 pt-4 sm:px-8">
      <BackLink href={ROUTES.settings} label="設定" />
      <div className="mt-8 grid justify-items-center gap-2 text-center">
        <AppMark size={64} />
        <p className="mt-3 font-heading text-2xl leading-none tracking-[0.08em]">
          {APP_NAME}
        </p>
        <p className="text-[13px] text-dusk">
          バージョン {process.env.NEXT_PUBLIC_APP_VERSION}
        </p>
        <p className="mt-2 text-[15px]">日常を、ひとことで整理</p>
      </div>
      <div className="mt-10 divide-y divide-thread">
        <NavRow label="更新の履歴" icon={History} />
        <NavRow label="利用規約" icon={FileText} />
        <NavRow label="プライバシーポリシー" icon={ShieldCheck} />
        <NavRow label="ライセンス" icon={Scale} />
        <NavRow label="お問い合わせ" icon={Mail} />
      </div>
    </section>
  );
}
