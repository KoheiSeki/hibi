import type { ReactNode } from "react";

import { AppFrame } from "@/components/app/app-frame";

/**
 * ログイン後の画面すべての枠。ヘッダーとタブバーを出す。
 *
 * ログイン画面とトップは、このグループの外に置き、枠を出さない。
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppFrame>{children}</AppFrame>;
}
