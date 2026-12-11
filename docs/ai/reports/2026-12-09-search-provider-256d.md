## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | provider-256d |
| Started at | 2026-12-09T00:42:39.427821+09:00 |
| Commit | 3f8caaba2bfe7b24dcc5ac6c71138e7299538acf |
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
| keyword | 0.328 | 0.328 | 0.308 | 0.307 |
| semantic | 0.814 | 0.869 | 0.772 | 0.762 |
| hybrid | 0.709 | 0.764 | 0.679 | 0.654 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 8 | 1.000 | 1.000 | 1.000 |
| notation | 8 | 0.125 | 0.375 | 0.375 |
| paraphrase | 8 | 0.188 | 0.881 | 0.463 |
| synonym | 8 | 0.000 | 1.000 | 1.000 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.0 ms | 4.3 ms |
| semantic | 300.8 ms | 444.0 ms |
| hybrid | 301.1 ms | 413.8 ms |
