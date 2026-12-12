import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { CAPTURE_SEARCH_MAX_LENGTH } from "./capture-search-params";

type CaptureSearchFormProps = {
  defaultQuery: string;
};

/**
 * 記録の検索欄。GET で `/captures?q=` へ遷移するだけで、状態は持たない。
 *
 * @param props.defaultQuery - 入力欄の初期値。検索中は現在の検索語。
 */
export function CaptureSearchForm({
  defaultQuery,
}: CaptureSearchFormProps): ReactNode {
  return (
    <form
      role="search"
      method="get"
      action="/captures"
      className="grid gap-2.5 pb-3"
    >
      <div className="flex gap-2">
        <Input
          type="search"
          name="q"
          defaultValue={defaultQuery}
          maxLength={CAPTURE_SEARCH_MAX_LENGTH}
          aria-label="記録を検索"
          placeholder="記録を検索"
          className="h-11 rounded-full border-[#D5E3D9] bg-[#F7FBF8] px-4 text-[1.0625rem] text-[#15201A] placeholder:text-[#5A6A62] focus-visible:border-[#1E6B43] focus-visible:ring-[#1E6B43]/20"
        />
        <Button
          type="submit"
          className="h-11 rounded-full bg-[#1E6B43] px-5 text-white hover:bg-[#1E6B43]/90"
        >
          検索
        </Button>
      </div>
    </form>
  );
}
