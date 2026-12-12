import { type ReactNode, Suspense } from "react";

import { CaptureListSkeleton } from "@/features/capture/capture-list-skeleton";
import { DigestSection } from "@/features/digest/digest-section";
import { BackLink } from "@/components/app/back-link";
import { requireUser } from "@/lib/auth/require-user";
import { ROUTES } from "@/lib/routes";

/**
 * ダイジェストの画面。今日(朝のダイジェスト)と先週(週次レビュー)の 2 つの節を出す。
 *
 * 認証済みのユーザーだけが開ける。取得を待つあいだは、記録の一覧と同じ
 * スケルトンを出す。
 */
export default async function DigestPage(): Promise<ReactNode> {
  await requireUser();

  return (
    <section className="mx-auto w-full max-w-2xl px-5 pb-32 pt-7 sm:px-8">
      <BackLink href={ROUTES.views} label="ビュー" />
      <h1 className="mb-6 mt-6 font-heading text-[22px] leading-none tracking-[0.04em] text-ink">
        ダイジェスト
      </h1>
      <Suspense fallback={<CaptureListSkeleton />}>
        <DigestSection />
      </Suspense>
    </section>
  );
}
