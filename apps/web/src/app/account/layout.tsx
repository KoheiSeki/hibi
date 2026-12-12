import type { ReactNode } from "react";

import { AppFrame } from "@/components/app/app-frame";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <AppFrame>
      <div className="mx-auto w-full max-w-2xl px-5 pt-4 sm:px-8">
        {children}
      </div>
    </AppFrame>
  );
}
