## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | provider-8d-tokens |
| Started at | 2026-12-09T14:21:26.195395+09:00 |
| Commit | 8a3228f94aa06a38299a50cd42f817c2aa34aada |
| Implementation | provider |
| Model | text-embedding-3-small |
| Base URL host | api.openai.com |
| Prompt version | - |
| Temperature | - |
| Repeats | 1 |
| Dimensions | 8 |
| Dataset | docs/ai/evals/capture-search-corpus-v1.jsonl (sha256:dfa59950f756) |
| Dataset | docs/ai/evals/capture-search-queries-v1.jsonl (sha256:6663aa8b5df1) |

## Comparison

Documents: 65. Queries: 32 scored, 0 disputed (excluded).

| Mode | Recall@5 | Recall@10 | MRR | nDCG@5 |
| --- | --- | --- | --- | --- |
| keyword | 0.359 | 0.359 | 0.363 | 0.356 |
| semantic | 0.477 | 0.616 | 0.372 | 0.365 |
| hybrid | 0.594 | 0.686 | 0.518 | 0.512 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 8 | 1.000 | 0.625 | 1.000 |
| notation | 8 | 0.250 | 0.375 | 0.500 |
| paraphrase | 8 | 0.188 | 0.219 | 0.188 |
| synonym | 8 | 0.000 | 0.688 | 0.688 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.2 ms | 4.8 ms |
| semantic | 298.2 ms | 408.8 ms |
| hybrid | 303.3 ms | 402.1 ms |
