## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | provider-256d-tokens |
| Started at | 2026-12-09T14:35:21.020730+09:00 |
| Commit | f64179482010ae37bd6a44c799a6ea15a54dfb35 |
| Implementation | provider |
| Model | text-embedding-3-small |
| Base URL host | api.openai.com |
| Prompt version | - |
| Temperature | - |
| Repeats | 1 |
| Dimensions | 256 |
| Dataset | docs/ai/evals/capture-search-corpus-v1.jsonl (sha256:dfa59950f756) |
| Dataset | docs/ai/evals/capture-search-queries-v1.jsonl (sha256:6663aa8b5df1) |

## Comparison

Documents: 65. Queries: 32 scored, 0 disputed (excluded).

| Mode | Recall@5 | Recall@10 | MRR | nDCG@5 |
| --- | --- | --- | --- | --- |
| keyword | 0.359 | 0.359 | 0.363 | 0.356 |
| semantic | 0.814 | 0.869 | 0.772 | 0.762 |
| hybrid | 0.741 | 0.780 | 0.723 | 0.697 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 8 | 1.000 | 1.000 | 1.000 |
| notation | 8 | 0.250 | 0.375 | 0.500 |
| paraphrase | 8 | 0.188 | 0.881 | 0.463 |
| synonym | 8 | 0.000 | 1.000 | 1.000 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.9 ms | 7.3 ms |
| semantic | 307.2 ms | 434.3 ms |
| hybrid | 314.9 ms | 542.2 ms |
