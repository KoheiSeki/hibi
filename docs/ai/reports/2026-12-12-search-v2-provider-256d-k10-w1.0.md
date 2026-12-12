## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | v2-provider-256d-k10-w1.0 |
| Started at | 2026-12-12T16:12:10.965405+09:00 |
| Commit | 8a076c86145cb264597e8d81a5e3e1d8d048b2ff |
| Implementation | provider |
| Model | text-embedding-3-small |
| Base URL host | api.openai.com |
| Prompt version | - |
| Temperature | - |
| Repeats | 1 |
| Dimensions | 256 |
| RRF k | 10 |
| Keyword weight | 1.0 |
| Dataset | docs/ai/evals/capture-search-corpus-v2.jsonl (sha256:c03397717a04) |
| Dataset | docs/ai/evals/capture-search-queries-v2.jsonl (sha256:0888118f78a9) |

## Comparison

Documents: 79. Queries: 50 scored, 0 disputed (excluded).

| Mode | Recall@5 | Recall@10 | MRR | nDCG@5 |
| --- | --- | --- | --- | --- |
| keyword | 0.490 | 0.490 | 0.498 | 0.485 |
| semantic | 0.861 | 0.891 | 0.834 | 0.828 |
| hybrid | 0.814 | 0.878 | 0.793 | 0.780 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 20 | 0.900 | 1.000 | 1.000 |
| notation | 11 | 0.273 | 0.455 | 0.545 |
| paraphrase | 10 | 0.350 | 0.905 | 0.570 |
| proper-noun | 18 | 0.722 | 0.944 | 0.944 |
| synonym | 9 | 0.000 | 1.000 | 1.000 |
| unseen | 6 | 0.833 | 1.000 | 1.000 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.5 ms | 6.0 ms |
| semantic | 324.3 ms | 437.8 ms |
| hybrid | 323.7 ms | 411.0 ms |
