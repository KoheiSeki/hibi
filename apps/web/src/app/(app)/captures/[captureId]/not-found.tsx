import Link from "next/link";

export default function CaptureNotFound() {
  return (
    <main className="mx-auto flex min-h-[calc(100svh-3.5rem)] w-full max-w-2xl items-center px-5 py-12 sm:px-8">
      <div className="w-full py-12 text-center">
        <span
          aria-hidden="true"
          className="mx-auto mb-5 block size-2.5 rounded-full bg-primary ring-4 ring-soft"
        />
        <h1 className="text-[1.65rem] font-medium tracking-[0.04em] text-ink [font-family:var(--font-capture-display),serif]">
          記録が見つかりません
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-dusk">
          削除されたか、表示できない記録です。一覧から別の記録を選んでください。
        </p>
        <Link
          href="/captures"
          className="mt-7 inline-flex h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-white no-underline outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-primary"
        >
          一覧へ戻る
        </Link>
      </div>
    </main>
  );
}
