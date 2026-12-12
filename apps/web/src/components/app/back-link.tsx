import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/**
 * 中の画面の左上に置く、戻るリンク。`chevron-left` と、戻り先の名前を Primary で出す。
 *
 * @param props.href - 戻り先。
 * @param props.label - 戻り先の画面の名前。
 */
export function BackLink({
  href,
  label,
}: {
  href: string;
  label: string;
}): ReactNode {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 text-[15px] text-primary no-underline outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-primary"
    >
      <ChevronLeft size={20} strokeWidth={1.5} aria-hidden="true" />
      {label}
    </Link>
  );
}
