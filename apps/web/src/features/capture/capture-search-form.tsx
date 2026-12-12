import type { ReactNode } from "react";

import { Search } from "lucide-react";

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
          className="h-11 rounded-full border-line bg-leaf px-4 text-[1.0625rem] text-ink placeholder:text-dusk focus-visible:border-primary focus-visible:ring-primary/20"
        />
        <Button
          type="submit"
          aria-label="検索"
          className="size-11 shrink-0 rounded-full bg-primary p-0 text-white hover:bg-primary/90"
        >
          <Search size={20} strokeWidth={1.5} aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
