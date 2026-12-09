## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | provider-64d |
| Started at | 2026-12-09T15:34:05.786097+09:00 |
| Commit | b0c0ef2f8c73de1ddece294c531bc41e055f17ec |
| Implementation | provider |
| Model | text-embedding-3-small |
| Base URL host | api.openai.com |
| Prompt version | - |
| Temperature | - |
| Repeats | 1 |
| Dimensions | 64 |
| Dataset | docs/ai/evals/capture-search-corpus-v1.jsonl (sha256:dfa59950f756) |
| Dataset | docs/ai/evals/capture-search-queries-v1.jsonl (sha256:6663aa8b5df1) |

## Comparison

Documents: 65. Queries: 32 scored, 0 disputed (excluded).

| Mode | Recall@5 | Recall@10 | MRR | nDCG@5 |
| --- | --- | --- | --- | --- |
| keyword | 0.359 | 0.359 | 0.363 | 0.356 |
| semantic | 0.727 | 0.811 | 0.631 | 0.627 |
| hybrid | 0.703 | 0.748 | 0.672 | 0.650 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 8 | 1.000 | 1.000 | 1.000 |
| notation | 8 | 0.250 | 0.375 | 0.500 |
| paraphrase | 8 | 0.188 | 0.594 | 0.375 |
| synonym | 8 | 0.000 | 0.938 | 0.938 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.2 ms | 4.5 ms |
| semantic | 461.2 ms | 581.2 ms |
| hybrid | 475.4 ms | 629.2 ms |
