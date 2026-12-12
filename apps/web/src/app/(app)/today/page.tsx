import { type ReactNode, Suspense } from "react";

import { CaptureListSkeleton } from "@/features/capture/capture-list-skeleton";
import { TodaySection } from "@/features/capture/today-section";
import { requireUser } from "@/lib/auth/require-user";
import { formatJstDateWithWeekday } from "@/lib/date-time";

/**
 * 今日の画面。
 *
 * 認証済みのユーザーだけが開ける。上に日付(「12月9日 水曜日」)を明朝で置き、その下に、
 * やることを並べる。一覧は、取得を待つあいだ、記録の一覧と同じスケルトンを出す。
 */
export default async function TodayPage(): Promise<ReactNode> {
  await requireUser();

  return (
    <section className="mx-auto w-full max-w-2xl px-5 pb-32 pt-7 sm:px-8">
      <h1 className="font-heading text-[22px] leading-none tracking-[0.04em] text-ink">
        {formatJstDateWithWeekday(new Date())}
      </h1>
      <Suspense fallback={<CaptureListSkeleton />}>
        <TodaySection />
      </Suspense>
    </section>
  );
}
