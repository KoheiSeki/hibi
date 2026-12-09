## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | provider-32d |
| Started at | 2026-12-09T14:52:39.020191+09:00 |
| Commit | 7d1301ca812f76d97826ca01c1723113c5393fbf |
| Implementation | provider |
| Model | text-embedding-3-small |
| Base URL host | api.openai.com |
| Prompt version | - |
| Temperature | - |
| Repeats | 1 |
| Dimensions | 32 |
| Dataset | docs/ai/evals/capture-search-corpus-v1.jsonl (sha256:dfa59950f756) |
| Dataset | docs/ai/evals/capture-search-queries-v1.jsonl (sha256:6663aa8b5df1) |

## Comparison

Documents: 65. Queries: 32 scored, 0 disputed (excluded).

| Mode | Recall@5 | Recall@10 | MRR | nDCG@5 |
| --- | --- | --- | --- | --- |
| keyword | 0.359 | 0.359 | 0.363 | 0.356 |
| semantic | 0.592 | 0.739 | 0.540 | 0.496 |
| hybrid | 0.569 | 0.678 | 0.587 | 0.540 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 8 | 1.000 | 0.875 | 1.000 |
| notation | 8 | 0.250 | 0.438 | 0.500 |
| paraphrase | 8 | 0.188 | 0.494 | 0.212 |
| synonym | 8 | 0.000 | 0.562 | 0.562 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.2 ms | 4.0 ms |
| semantic | 283.9 ms | 396.9 ms |
| hybrid | 304.7 ms | 412.7 ms |
