## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | v2-provider-256d-k10-w0.25 |
| Started at | 2026-12-12T16:09:13.235433+09:00 |
| Commit | 99ce40502e3e5b6e9170006be88e8c19bda4c3d1 |
| Implementation | provider |
| Model | text-embedding-3-small |
| Base URL host | api.openai.com |
| Prompt version | - |
| Temperature | - |
| Repeats | 1 |
| Dimensions | 256 |
| RRF k | 10 |
| Keyword weight | 0.25 |
| Dataset | docs/ai/evals/capture-search-corpus-v2.jsonl (sha256:c03397717a04) |
| Dataset | docs/ai/evals/capture-search-queries-v2.jsonl (sha256:0888118f78a9) |

## Comparison

Documents: 79. Queries: 50 scored, 0 disputed (excluded).

| Mode | Recall@5 | Recall@10 | MRR | nDCG@5 |
| --- | --- | --- | --- | --- |
| keyword | 0.490 | 0.490 | 0.498 | 0.485 |
| semantic | 0.861 | 0.891 | 0.834 | 0.828 |
| hybrid | 0.867 | 0.906 | 0.827 | 0.822 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 20 | 0.900 | 1.000 | 1.000 |
| notation | 11 | 0.273 | 0.455 | 0.500 |
| paraphrase | 10 | 0.350 | 0.905 | 0.885 |
| proper-noun | 18 | 0.722 | 0.944 | 0.944 |
| synonym | 9 | 0.000 | 1.000 | 1.000 |
| unseen | 6 | 0.833 | 1.000 | 1.000 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.5 ms | 6.9 ms |
| semantic | 318.1 ms | 415.4 ms |
| hybrid | 317.6 ms | 397.5 ms |
