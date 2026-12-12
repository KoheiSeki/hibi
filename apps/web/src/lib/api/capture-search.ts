import { SearchCapturesData } from "@misura/api-client";

export type CaptureSearchMode = NonNullable<
  SearchCapturesData["query"]["mode"]
>;

export type CaptureSearch = { q: string; mode: CaptureSearchMode };
