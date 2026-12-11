## Run

| Item | Value |
| --- | --- |
| Suite | classification |
| Label | openai-gpt-4o-mini |
| Started at | 2026-12-02T01:15:56.814639+09:00 |
| Commit | df3d86d6700b2a6453820f402a2bb52f4eb22c81 |
| Implementation | llm |
| Model | gpt-4o-mini |
| Base URL host | api.openai.com |
| Prompt version | capture-llm-classify-v1 |
| Temperature | 0.0 |
| Repeats | 3 |
| Dataset | docs/ai/evals/capture-classification-v1.jsonl (sha256:4f7cf04e536e) |

## Summary

| Metric | Value |
| --- | --- |
| Accuracy | 0.950 |
| Macro-F1 | 0.951 |
| Failures | 0 |
| Invalid outputs | 0 |
| Disputed cases | 0 |
| Accuracy (mean ± std) | 0.950 ± 0.000 |
| Macro-F1 (mean ± std) | 0.951 ± 0.000 |
| Clarify F1 (mean ± std) | 0.000 ± 0.000 |

## Per category

| Category | Precision | Recall | F1 | Support |
| --- | --- | --- | --- | --- |
| shopping | 0.923 | 1.000 | 0.960 | 36 |
| reminder | 1.000 | 0.917 | 0.957 | 36 |
| expense | 1.000 | 0.917 | 0.957 | 36 |
| note | 1.000 | 0.917 | 0.957 | 36 |
| chat | 0.857 | 1.000 | 0.923 | 36 |

## Confusion matrix

Rows are the expected category and columns are the predicted category. The diagonal counts correct predictions.

| Expected \ Predicted | shopping | reminder | expense | note | chat |
| --- | --- | --- | --- | --- | --- |
| shopping | **36** | 0 | 0 | 0 | 0 |
| reminder | 0 | **33** | 0 | 0 | 3 |
| expense | 3 | 0 | **33** | 0 | 0 |
| note | 0 | 0 | 0 | **33** | 3 |
| chat | 0 | 0 | 0 | 0 | **36** |

## Clarification

Support is the number of records that should be clarified. Failed calls are excluded.

| Precision | Recall | F1 | Support |
| --- | --- | --- | --- |
| 0.000 | 0.000 | 0.000 | 33 |

## Calibration

| Confidence | Count | Accuracy |
| --- | --- | --- |
| 0.0 to 0.1 | 0 | - |
| 0.1 to 0.2 | 0 | - |
| 0.2 to 0.3 | 0 | - |
| 0.3 to 0.4 | 0 | - |
| 0.4 to 0.5 | 0 | - |
| 0.5 to 0.6 | 0 | - |
| 0.6 to 0.7 | 0 | - |
| 0.7 to 0.8 | 6 | 0.500 |
| 0.8 to 0.9 | 48 | 0.938 |
| 0.9 to 1.0 | 126 | 0.976 |

## By tag

| Tag | Accuracy | Cases |
| --- | --- | --- |
| ambiguous | 0.818 | 33 |
| amount | 0.889 | 27 |
| basic | 1.000 | 45 |
| colloquial | 0.867 | 45 |
| mixed | 1.000 | 18 |
| notation | 1.000 | 21 |
| relative-date | 1.000 | 30 |

## Latency and cost

Latency covers every call, including failed ones, and excludes time spent waiting for a free slot.

| Item | Value |
| --- | --- |
| Latency p50 | 1,243.4 ms |
| Latency p95 | 2,018.7 ms |
| Calls | 180 |
| Input tokens | 35,556 |
| Output tokens | 3,273 |
