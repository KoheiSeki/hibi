## Run

| Item | Value |
| --- | --- |
| Suite | classification |
| Label | jev |
| Started at | 2026-11-30T00:29:20.363308+09:00 |
| Commit | 4681f21f780d211615e22c9e7d85db05a900c705 |
| Implementation | jev |
| Model | jev-1.13.0 |
| Base URL host | - |
| Prompt version | capture-classify-v1 |
| Temperature | - |
| Repeats | 1 |
| Dataset | docs/ai/evals/capture-classification-v1.jsonl (sha256:4f7cf04e536e) |

## Summary

| Metric | Value |
| --- | --- |
| Accuracy | 0.917 |
| Macro-F1 | 0.916 |
| Failures | 0 |
| Invalid outputs | 0 |
| Disputed cases | 0 |

## Per category

| Category | Precision | Recall | F1 | Support |
| --- | --- | --- | --- | --- |
| shopping | 1.000 | 0.833 | 0.909 | 12 |
| reminder | 0.846 | 0.917 | 0.880 | 12 |
| expense | 0.923 | 1.000 | 0.960 | 12 |
| note | 1.000 | 0.833 | 0.909 | 12 |
| chat | 0.857 | 1.000 | 0.923 | 12 |

## Confusion matrix

Rows are the expected category and columns are the predicted category. The diagonal counts correct predictions.

| Expected \ Predicted | shopping | reminder | expense | note | chat |
| --- | --- | --- | --- | --- | --- |
| shopping | **10** | 1 | 1 | 0 | 0 |
| reminder | 0 | **11** | 0 | 0 | 1 |
| expense | 0 | 0 | **12** | 0 | 0 |
| note | 0 | 1 | 0 | **10** | 1 |
| chat | 0 | 0 | 0 | 0 | **12** |

## Clarification

Support is the number of records that should be clarified. Failed calls are excluded.

| Precision | Recall | F1 | Support |
| --- | --- | --- | --- |
| 0.400 | 0.364 | 0.381 | 11 |

## Calibration

| Confidence | Count | Accuracy |
| --- | --- | --- |
| 0.0 to 0.1 | 0 | - |
| 0.1 to 0.2 | 0 | - |
| 0.2 to 0.3 | 1 | 0.000 |
| 0.3 to 0.4 | 0 | - |
| 0.4 to 0.5 | 1 | 1.000 |
| 0.5 to 0.6 | 3 | 0.333 |
| 0.6 to 0.7 | 5 | 0.600 |
| 0.7 to 0.8 | 3 | 1.000 |
| 0.8 to 0.9 | 5 | 1.000 |
| 0.9 to 1.0 | 42 | 1.000 |

## By tag

| Tag | Accuracy | Cases |
| --- | --- | --- |
| ambiguous | 0.818 | 11 |
| amount | 0.889 | 9 |
| basic | 1.000 | 15 |
| colloquial | 0.867 | 15 |
| mixed | 0.500 | 6 |
| notation | 1.000 | 7 |
| relative-date | 0.900 | 10 |

## Latency and cost

Latency covers every call, including failed ones, and excludes time spent waiting for a free slot.

| Item | Value |
| --- | --- |
| Latency p50 | 164.7 ms |
| Latency p95 | 208.3 ms |
| Calls | 60 |
| Input tokens | 29,259 |
| Output tokens | 4,093 |
