import type { ReactNode } from "react";

type CapturePageFrameProps = {
  dateLabel: string;
  children: ReactNode;
  composer: ReactNode;
  search: ReactNode;
};

export function CapturePageFrame({
  dateLabel,
  children,
  composer,
  search,
}: CapturePageFrameProps) {
  return (
    <section className="mx-auto flex min-h-[calc(100svh-3.5rem)] w-full max-w-2xl flex-col">
      <header className="px-5 pb-2 pt-7 sm:px-8">
        <p className="font-heading text-[22px] leading-none tracking-[0.04em] text-ink">
          {dateLabel}
        </p>
      </header>

      <div className="px-5 pb-2 sm:px-8">{search}</div>

      <div className="flex-1 px-5 pb-40 sm:px-8">{children}</div>

      <div
        data-slot="capture-composer-region"
        className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 lg:bottom-0 bg-field px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-2 sm:px-6"
      >
        <div className="mx-auto w-full max-w-2xl">{composer}</div>
      </div>
    </section>
  );
}
