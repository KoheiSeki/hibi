## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | provider-128d |
| Started at | 2026-12-09T15:57:19.877621+09:00 |
| Commit | 695ec88975e2dbbfa905c5bc008f48784916cfc5 |
| Implementation | provider |
| Model | text-embedding-3-small |
| Base URL host | api.openai.com |
| Prompt version | - |
| Temperature | - |
| Repeats | 1 |
| Dimensions | 128 |
| Dataset | docs/ai/evals/capture-search-corpus-v1.jsonl (sha256:dfa59950f756) |
| Dataset | docs/ai/evals/capture-search-queries-v1.jsonl (sha256:6663aa8b5df1) |

## Comparison

Documents: 65. Queries: 32 scored, 0 disputed (excluded).

| Mode | Recall@5 | Recall@10 | MRR | nDCG@5 |
| --- | --- | --- | --- | --- |
| keyword | 0.359 | 0.359 | 0.363 | 0.356 |
| semantic | 0.802 | 0.838 | 0.667 | 0.686 |
| hybrid | 0.725 | 0.748 | 0.674 | 0.659 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 8 | 1.000 | 1.000 | 1.000 |
| notation | 8 | 0.250 | 0.438 | 0.500 |
| paraphrase | 8 | 0.188 | 0.769 | 0.400 |
| synonym | 8 | 0.000 | 1.000 | 1.000 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.1 ms | 4.6 ms |
| semantic | 425.6 ms | 605.9 ms |
| hybrid | 425.5 ms | 664.7 ms |
