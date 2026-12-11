## Run

| Item | Value |
| --- | --- |
| Suite | search |
| Label | provider-8d |
| Started at | 2026-12-09T00:38:54.579866+09:00 |
| Commit | 3aac2811cfb5b8383ea1d3dbc6c91fcdba1354a7 |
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
| keyword | 0.328 | 0.328 | 0.308 | 0.307 |
| semantic | 0.477 | 0.616 | 0.372 | 0.365 |
| hybrid | 0.562 | 0.670 | 0.474 | 0.468 |

## By tag

| Tag | Queries | keyword | semantic | hybrid |
| --- | --- | --- | --- | --- |
| exact | 8 | 1.000 | 0.625 | 1.000 |
| notation | 8 | 0.125 | 0.375 | 0.375 |
| paraphrase | 8 | 0.188 | 0.219 | 0.188 |
| synonym | 8 | 0.000 | 0.688 | 0.688 |

## Latency

Latency is per query. semantic and hybrid include embedding the query, keyword does not. Disputed queries are counted.

| Mode | p50 | p95 |
| --- | --- | --- |
| keyword | 1.1 ms | 4.3 ms |
| semantic | 290.0 ms | 366.5 ms |
| hybrid | 303.2 ms | 368.1 ms |
