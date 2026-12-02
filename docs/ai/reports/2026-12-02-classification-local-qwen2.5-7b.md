## Run

| Item | Value |
| --- | --- |
| Suite | classification |
| Label | local-qwen2.5-7b |
| Started at | 2026-12-02T01:27:34.066987+09:00 |
| Commit | e5d4b119545001b4cb1c2a2e59f941a0f81525b2 |
| Implementation | llm |
| Model | mlx-community/Qwen2.5-7B-Instruct-4bit |
| Base URL host | localhost:8080 |
| Prompt version | capture-llm-classify-v1 |
| Temperature | 0.0 |
| Repeats | 3 |
| Dataset | docs/ai/evals/capture-classification-v1.jsonl (sha256:4f7cf04e536e) |

## Summary

| Metric | Value |
| --- | --- |
| Accuracy | 0.750 |
| Macro-F1 | 0.717 |
| Failures | 0 |
| Invalid outputs | 0 |
| Disputed cases | 0 |
| Accuracy (mean ± std) | 0.750 ± 0.000 |
| Macro-F1 (mean ± std) | 0.717 ± 0.000 |
| Clarify F1 (mean ± std) | 0.000 ± 0.000 |

## Per category

| Category | Precision | Recall | F1 | Support |
| --- | --- | --- | --- | --- |
| shopping | 0.917 | 0.917 | 0.917 | 36 |
| reminder | 0.833 | 0.833 | 0.833 | 36 |
| expense | 0.857 | 1.000 | 0.923 | 36 |
| note | 0.500 | 0.833 | 0.625 | 36 |
| chat | 1.000 | 0.167 | 0.286 | 36 |

## Confusion matrix

Rows are the expected category and columns are the predicted category. The diagonal counts correct predictions.

| Expected \ Predicted | shopping | reminder | expense | note | chat |
| --- | --- | --- | --- | --- | --- |
| shopping | **33** | 0 | 3 | 0 | 0 |
| reminder | 0 | **30** | 3 | 3 | 0 |
| expense | 0 | 0 | **36** | 0 | 0 |
| note | 3 | 3 | 0 | **30** | 0 |
| chat | 0 | 3 | 0 | 27 | **6** |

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
| 0.7 to 0.8 | 0 | - |
| 0.8 to 0.9 | 33 | 0.273 |
| 0.9 to 1.0 | 147 | 0.857 |

## By tag

| Tag | Accuracy | Cases |
| --- | --- | --- |
| ambiguous | 0.727 | 33 |
| amount | 0.889 | 27 |
| basic | 0.800 | 45 |
| colloquial | 0.667 | 45 |
| mixed | 0.333 | 18 |
| notation | 0.857 | 21 |
| relative-date | 0.800 | 30 |

## Latency and cost

Latency covers every call, including failed ones, and excludes time spent waiting for a free slot.

| Item | Value |
| --- | --- |
| Latency p50 | 1,276.5 ms |
| Latency p95 | 1,610.0 ms |
| Calls | 180 |
| Input tokens | 36,261 |
| Output tokens | 3,420 |
