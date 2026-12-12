/**
 * 記録が 1 件も無いときの表示。説明は書かず、1 行だけ置く。
 *
 * 糸の最初の節(点)と、体言止めの 1 行。イラストや枠は置かない。
 */
export function CaptureEmptyState() {
  return (
    <div className="flex min-h-56 items-center px-2">
      <div className="grid grid-cols-[1.15rem_minmax(0,1fr)] items-center gap-3">
        <span
          aria-hidden="true"
          className="size-2.5 justify-self-center rounded-full bg-primary ring-4 ring-field"
        />
        <p className="text-[15px] text-dusk">ひとこと残すと、ここに並ぶ</p>
      </div>
    </div>
  );
}
