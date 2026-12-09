# Week 10.5 評価の仕組みと hybrid 検索 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 分類と route、検索の品質を、版の決まった評価データで測ってレポートに残し、Jev、商用の LLM、手元の open-weight モデルを同じ方法で比べられるようにする。検索に RRF の hybrid を足し、3 方式を数字で比べる。

**Architecture:** 評価は `hibi/evals/` に置き、Hibi の adapter と policy をそのまま呼ぶ。指標の計算は純粋関数に分け、run は分類器と embedder を引数で受けるので、テストは fake だけで回る。実モデルは `python -m hibi.evals` を手で実行し、レポート(Markdown と JSON)を `docs/ai/reports/` に commit する。

**Tech Stack:** Python 3.14、asyncio、Pydantic、OpenAI SDK(OpenAI 互換の接続先)、pytest(`asyncio_mode = "auto"`)、just。

**Spec:** `docs/architecture/30-week10-5-evaluation-and-hybrid-search.md`

## Global Constraints

- 通常の pytest と CI は外部の API を呼ばない。実モデルの評価は手で実行する
- 評価データは `docs/ai/evals/` に JSON Lines で置き、ファイル名に版を付ける(`-v1`)。既存の `capture-route-v1.jsonl` は fake 用の表なので、変えない、評価に使わない
- 評価データの正解は、Claude が案を作り、ユーザーが全件を確かめて確定する。`disputed` の tag が付いたケースは、指標から外し、件数だけ出す
- レポートは `docs/ai/reports/YYYY-MM-DD-<suite>-<label>.{md,json}`。本文は英語。API キーは書かない。base URL は host だけ
- 実行中の失敗(timeout)は再試行せず、失敗として数える。Ctrl-C ではレポートを書かない
- `LlmCaptureClassifier`: temperature 0、prompt の版 `capture-llm-classify-v1`。`hibi/ai/factory.py` に繋がない
- hybrid: RRF、`k = 60`、rank は 1 始まり、同点は capture ID の昇順。API の既定の mode は `keyword` のまま。画面は変えない
- 本番の embedding の次元(`vector(8)`)は変えない。評価だけ、次元を変えて測れる
- docstring は日本語の Google style(全角括弧を使わない、RUF002/003)。router は `Args:` と `Returns:` を付けない(CLAUDE.md)
- 実装の分担: Claude は RED のテストと評価データの案を書く。`src/` はユーザーが書く。Step 3 は layer ごとに、関数名と概要を箇条書きで書く(Week 10 と同じ形式)
- 検証は `uv run --project apps/api pytest apps/api/tests`、`uv run --project apps/api ruff check apps/api/src apps/api/tests scripts`、`ruff format --check`(同じ範囲)、`uv run --project apps/api ty check apps/api/src`。API の型を変えた Task は `just openapi` と `corepack pnpm typecheck`
- commit メッセージに `Co-Authored-By:` を付けない

## Review Focus

1. base URL にユーザー名やパスワードが入っていても、レポートには host しか出ない(キーの漏れ) → Task 4
2. 評価データの 1 行が壊れていると、モデルを 1 回も呼ばずに、ファイル名と行番号を示して止まる → Task 1、Task 4
3. Ctrl-C で止めたとき、途中までの結果をレポートとして残さない → Task 4
4. 同じ日に同じ label で 2 回実行しても、先のレポートを上書きしない → Task 4
5. 手元のモデルのサーバーが usage(トークン数)を返さなくても落ちず、トークン数は「不明」として出る → Task 5

## File Structure

| ファイル | 責務 |
| --- | --- |
| `apps/api/src/hibi/evals/__init__.py` (新規) | 空 |
| `apps/api/src/hibi/evals/constants.py` (新規) | `REPO_ROOT`、評価データとレポートの既定のパス、`DISPUTED_TAG` |
| `apps/api/src/hibi/evals/datasets.py` (新規) | 評価データの読み込みと検証 |
| `apps/api/src/hibi/evals/metrics.py` (新規) | 指標の計算。純粋関数 |
| `apps/api/src/hibi/evals/report.py` (新規) | 実行の metadata、git の状態、レポートのパスと書き出し |
| `apps/api/src/hibi/evals/classification.py` (新規) | 分類の run、集計、Markdown |
| `apps/api/src/hibi/evals/search.py` (新規) | 検索の run、集計、Markdown |
| `apps/api/src/hibi/evals/__main__.py` (新規) | CLI |
| `apps/api/src/hibi/ai/usage.py` (新規) | LLM の呼び出し回数、トークン数、不正な出力の数を数える入れ物 |
| `apps/api/src/hibi/ai/llm_classifier.py` (新規) | `LlmCaptureClassifier` |
| `apps/api/src/hibi/ai/provider_embedder.py` (変更) | 次元を引数で受ける |
| `apps/api/src/hibi/ai/tokens.py` (変更。Task 9) | keyword 検索の語の分け方。表記をそろえてから分ける |
| `apps/api/src/hibi/modules/captures/{search,types,service,router}.py` (変更) | hybrid |
| `docs/ai/evals/capture-classification-v1.jsonl`、`capture-search-corpus-v1.jsonl`、`capture-search-queries-v1.jsonl` (新規) | 評価データ |
| `docs/ai/reports/` (新規) | レポート |
| `justfile` (変更) | `eval-classification`、`eval-search` |

---

### Task 1: 評価データの読み込みと検証

**Files:**

- Create: `apps/api/src/hibi/evals/__init__.py`、`apps/api/src/hibi/evals/constants.py`、`apps/api/src/hibi/evals/datasets.py`
- Test: `apps/api/tests/test_eval_datasets.py`

**Interfaces:**

- Consumes: `hibi.ai.classification.CAPTURE_CATEGORIES`
- Produces:
  - `evals/constants.py`: `REPO_ROOT: Path`(`Path(__file__).resolve().parents[5]`)、`EVALS_DIR = REPO_ROOT / "docs" / "ai" / "evals"`、`REPORTS_DIR = REPO_ROOT / "docs" / "ai" / "reports"`
  - `CLASSIFICATION_DATASET = EVALS_DIR / "capture-classification-v1.jsonl"`、`SEARCH_CORPUS = EVALS_DIR / "capture-search-corpus-v1.jsonl"`、`SEARCH_QUERIES = EVALS_DIR / "capture-search-queries-v1.jsonl"`
  - `DISPUTED_TAG = "disputed"`
  - `ClassificationCase(case_id: str, raw_text: str, expected_category: str, should_clarify: bool, tags: tuple[str, ...])`(frozen dataclass)
  - `SearchDocumentCase(doc_id: str, text: str)`、`SearchQueryCase(query_id: str, query: str, relevant_doc_ids: frozenset[str], tags: tuple[str, ...])`
  - `LoadedDataset[T](path: Path, sha256: str, cases: tuple[T, ...])`
  - `DatasetError(Exception)` — メッセージに、ファイル名と行番号(1 始まり)を含む
  - `load_classification_cases(path: Path) -> LoadedDataset[ClassificationCase]`
  - `load_search_dataset(corpus_path: Path, queries_path: Path) -> tuple[LoadedDataset[SearchDocumentCase], LoadedDataset[SearchQueryCase]]`

- [x] **Step 1: Write the failing tests** in `tests/test_eval_datasets.py`(`tmp_path` にファイルを書いて読む)

```python
def test_loads_classification_cases_and_hashes_the_file(tmp_path): ...
    # 2 行 + 空行。cases の件数 2、tags は tuple、sha256 は hashlib.sha256(bytes).hexdigest() と一致

def test_rejects_an_unknown_category_with_the_line_number(tmp_path): ...
    # 2 行目が "expectedCategory": "learning" → DatasetError、str(error) に "line 2" とファイル名

def test_rejects_a_duplicate_case_id(tmp_path): ...            # "line 2" と "cls-001"
def test_rejects_a_missing_field_and_invalid_json(tmp_path): ...  # rawText 欠落、壊れた JSON の両方
def test_rejects_an_empty_raw_text(tmp_path): ...               # "   " も不可

def test_loads_the_search_corpus_and_queries(tmp_path): ...
    # relevant_doc_ids は frozenset

def test_rejects_a_query_whose_relevant_doc_is_not_in_the_corpus(tmp_path): ...
    # queries の line 1、"doc-999"

def test_rejects_a_query_without_relevant_docs(tmp_path): ...   # "relevantDocIds": []
```

- [x] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_datasets.py -v`
Expected: FAIL(`ModuleNotFoundError: hibi.evals`)

- [x] **Step 3: Implement**

**evals**(`evals/datasets.py`)

- `load_classification_cases(path)`: バイト列を読み、SHA-256 を取る。行ごとに JSON を読み(空行は飛ばす)、必須の項目、型、category、ID の重複、空の本文を確かめる。最初の不正で `DatasetError(f"{path.name} line {n}: ...")`
- `load_search_dataset(corpus_path, queries_path)`: 2 つを同じ規則で読み、`relevantDocIds` が空でないこと、すべて corpus にあることを確かめる
- JSON の項目名(camelCase)と dataclass の名前(snake_case)の対応は、この file の中で閉じる

- [x] **Step 4: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_datasets.py -v`、`ruff check`、`ty check apps/api/src`
Expected: PASS

- [x] **Step 5: Commit**

```bash
git add apps/api/src/hibi/evals apps/api/tests/test_eval_datasets.py
git commit -m "feat(evals): load and validate versioned evaluation datasets"
```

---

### Task 2: 分類の評価データ

**Files:**

- Create: `docs/ai/evals/capture-classification-v1.jsonl`
- Test: `apps/api/tests/test_eval_datasets.py`(既存の file に 1 件足す)

**Interfaces:**

- Consumes: Task 1 の `load_classification_cases`、`constants.CLASSIFICATION_DATASET`

- [x] **Step 1: Write the failing test**

```python
def test_the_committed_classification_dataset_is_valid_and_balanced() -> None:
    dataset = load_classification_cases(CLASSIFICATION_DATASET)
    counts = Counter(case.expected_category for case in dataset.cases)
    assert len(dataset.cases) >= 60
    assert all(counts[category] >= 10 for category in CAPTURE_CATEGORIES)
    assert sum(case.should_clarify for case in dataset.cases) >= 10
```

- [x] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_datasets.py -v -k committed`
Expected: FAIL(`FileNotFoundError`)

- [x] **Step 3: Claude が案を作る**

- 5 つの category を 10〜12 件ずつ、`shouldClarify: true` を 10〜12 件。ID は `cls-001` から連番
- tags は `basic`、`relative-date`、`amount`、`colloquial`、`notation`、`mixed`、`ambiguous` から付ける。各 category に `basic` 以外の tag を半分以上入れる
- `shouldClarify: true` の `expectedCategory` は、人が一番ありそうだと思う category にする(例: 「あれやっといて」は `chat`)

- [x] **Step 4: ユーザーが全件を確かめて確定する**

迷った行は `disputed` を tags に足す(指標から外れる)。確定したら、Step 1 のテストを流す。
Run: `uv run --project apps/api pytest apps/api/tests/test_eval_datasets.py -v`
Expected: PASS

- [x] **Step 5: Commit**

```bash
git add docs/ai/evals/capture-classification-v1.jsonl apps/api/tests/test_eval_datasets.py
git commit -m "test(evals): add the capture classification dataset v1"
```

---

### Task 3: 指標の計算

**Files:**

- Create: `apps/api/src/hibi/evals/metrics.py`
- Test: `apps/api/tests/test_eval_metrics.py`

**Interfaces:**

- Produces:
  - `LabelScores(precision: float, recall: float, f1: float, support: int)`
  - `accuracy(expected: Sequence[str], predicted: Sequence[str]) -> float`
  - `per_label_scores(expected, predicted, *, labels: Sequence[str]) -> dict[str, LabelScores]`
  - `macro_f1(scores: Mapping[str, LabelScores]) -> float` — `support > 0` の label だけを平均する
  - `confusion_matrix(expected, predicted, *, labels: Sequence[str]) -> dict[str, dict[str, int]]` — 行は正解、列は予測。`labels` に無い予測(`"error"` など)も列に加える
  - `binary_scores(expected: Sequence[bool], predicted: Sequence[bool]) -> LabelScores`
  - `CalibrationBin(lower: float, upper: float, count: int, accuracy: float | None)`
  - `calibration_bins(confidences: Sequence[float], correct: Sequence[bool], *, bin_count: int = 10) -> list[CalibrationBin]`
  - `percentile(values: Sequence[float], q: float) -> float | None` — nearest-rank 法。空なら None
  - `recall_at_k(ranked: Sequence[str], relevant: AbstractSet[str], k: int) -> float`
  - `reciprocal_rank(ranked, relevant) -> float`
  - `ndcg_at_k(ranked, relevant, k: int) -> float` — 関連は 2 値、割引は `1 / log2(rank + 1)`
  - `mean_and_std(values: Sequence[float]) -> tuple[float, float]` — std は標本標準偏差。1 件なら 0.0

- [x] **Step 1: Write the failing tests** in `tests/test_eval_metrics.py`

```python
_EXPECTED = ["shopping", "shopping", "note", "chat"]
_PREDICTED = ["shopping", "note", "note", "chat"]
_LABELS = ["shopping", "reminder", "expense", "note", "chat"]

def test_accuracy() -> None:
    assert accuracy(_EXPECTED, _PREDICTED) == 0.75
    assert accuracy([], []) == 0.0

def test_per_label_scores_and_macro_f1() -> None:
    scores = per_label_scores(_EXPECTED, _PREDICTED, labels=_LABELS)
    assert scores["shopping"] == LabelScores(precision=1.0, recall=0.5, f1=pytest.approx(2 / 3), support=2)
    assert scores["note"].precision == 0.5 and scores["note"].recall == 1.0
    assert scores["reminder"] == LabelScores(precision=0.0, recall=0.0, f1=0.0, support=0)
    assert macro_f1(scores) == pytest.approx((2 / 3 + 2 / 3 + 1.0) / 3)

def test_confusion_matrix_keeps_unknown_predictions() -> None:
    matrix = confusion_matrix(["shopping", "note"], ["note", "error"], labels=_LABELS)
    assert matrix["shopping"]["note"] == 1
    assert matrix["note"]["error"] == 1

def test_binary_scores() -> None:
    assert binary_scores([True, True, False], [True, False, True]) == LabelScores(
        precision=0.5, recall=0.5, f1=0.5, support=2
    )

def test_calibration_bins_put_one_in_the_last_bin() -> None:
    bins = calibration_bins([0.95, 0.72, 0.65, 1.0], [True, False, True, True])
    assert len(bins) == 10
    assert (bins[9].count, bins[9].accuracy) == (2, 1.0)
    assert (bins[7].count, bins[7].accuracy) == (1, 0.0)
    assert (bins[6].count, bins[6].accuracy) == (1, 1.0)
    assert (bins[0].count, bins[0].accuracy) == (0, None)
    assert calibration_bins([0.7], [True])[7].count == 1  # 浮動小数の 0.7 * 10 で区間がずれない

def test_percentile_uses_nearest_rank() -> None:
    assert percentile([40, 10, 30, 20], 50) == 20
    assert percentile([40, 10, 30, 20], 95) == 40
    assert percentile([], 50) is None

def test_retrieval_metrics() -> None:
    ranked, relevant = ["d3", "d1", "d2"], {"d1", "d2"}
    assert recall_at_k(ranked, relevant, 1) == 0.0
    assert recall_at_k(ranked, relevant, 2) == 0.5
    assert recall_at_k(ranked, relevant, 3) == 1.0
    assert reciprocal_rank(ranked, relevant) == 0.5
    assert reciprocal_rank(["d9"], relevant) == 0.0
    assert ndcg_at_k(ranked, relevant, 3) == pytest.approx(
        (1 / math.log2(3) + 1 / math.log2(4)) / (1 + 1 / math.log2(3))
    )

def test_mean_and_std() -> None:
    assert mean_and_std([0.8]) == (0.8, 0.0)
    assert mean_and_std([0.7, 0.9]) == (pytest.approx(0.8), pytest.approx(0.14142, abs=1e-5))
```

- [x] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_metrics.py -v`
Expected: FAIL(`ModuleNotFoundError: hibi.evals.metrics`)

- [x] **Step 3: Implement**

**evals**(`evals/metrics.py`、純粋関数)

- 割り算の分母が 0 のときは 0.0 を返す(precision、recall、f1、accuracy、recall の relevant が空)
- `calibration_bins`: 区間の番号は `min(int(Decimal(str(c)) * bin_count), bin_count - 1)`。浮動小数のまま掛けない
- `percentile`: 昇順に並べ、`max(1, ceil(q * n / 100))` 番目(1 始まり)。下限を 1 にするのは、q = 0 で 0 番目になり、`[-1]` が黙って最大値を返すのを防ぐため。`q * n / 100` の順にするのは、整数のまま掛けてから割るため
- `mean_and_std`: `statistics.mean` と `statistics.stdev`

- [x] **Step 4: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_metrics.py -v`、`ruff check`、`ty check apps/api/src`
Expected: PASS

- [x] **Step 5: Commit**

```bash
git add apps/api/src/hibi/evals/metrics.py apps/api/tests/test_eval_metrics.py
git commit -m "feat(evals): add classification and retrieval metrics"
```

---

### Task 4: 分類の run、レポート、CLI

**Files:**

- Create: `apps/api/src/hibi/ai/usage.py`、`apps/api/src/hibi/evals/report.py`、`apps/api/src/hibi/evals/classification.py`、`apps/api/src/hibi/evals/__main__.py`、`docs/ai/reports/.gitkeep`
- Modify: `justfile`
- Test: `apps/api/tests/test_eval_report.py`、`apps/api/tests/test_eval_classification.py`

**Interfaces:**

- Consumes: Task 1 の dataset、Task 3 の指標、`hibi.ai.classification.CaptureClassifier`、`ClassificationTimeoutError`、`CAPTURE_QUESTION_VERSION`、`hibi.modules.captures.policies.normalize_classification`、`decide_capture_route`、`CAPTURE_ROUTE_CLARIFY`、`CAPTURE_CATEGORIES`
- Produces:
  - `hibi.ai.classification.CallUsage(input_tokens: int | None, output_tokens: int | None)` と `Classification.usage: CallUsage | None = None` — 1 回の呼び出しのトークン数。分類器が返す。報告されない値は None。Jev は SDK の `result.usage` を入れる
  - `hibi.ai.usage.LlmUsage`(可変の dataclass): `calls: int = 0`、`input_tokens: int | None = 0`、`output_tokens: int | None = 0`、`add(*, input_tokens: int | None, output_tokens: int | None) -> None`(片方でも None が来たら、その項目を以後 None にする。「不明」を 0 と混ぜない)。評価の側で、予測の `usage` を足し合わせるのに使う
  - `DatasetRef(path: str, sha256: str)` — path はリポジトリからの相対パス
  - `RunMetadata(suite: str, label: str, started_at: datetime, git_sha: str, git_dirty: bool, datasets: tuple[DatasetRef, ...], implementation: str, model: str | None, base_url_host: str | None, prompt_version: str | None, temperature: float | None, repeats: int, dimensions: int | None = None)`（`dimensions` は search だけが使う embedding の次元数。分類は None で、Run の表に `-`）
  - `base_url_host(base_url: str | None) -> str | None` — `urlsplit(...).hostname` と port だけ
  - `git_state(repo_root: Path) -> tuple[str, bool]` — `git rev-parse HEAD` と `git status --porcelain` が空でないか
  - `report_paths(reports_dir: Path, *, suite: str, label: str, started_at: datetime) -> tuple[Path, Path]` — 既にあれば `-2`、`-3` を付ける
  - `write_report(*, metadata: RunMetadata, metrics: Mapping[str, object], cases: Sequence[Mapping[str, object]], markdown: str, reports_dir: Path) -> tuple[Path, Path]` — JSON は `{"metadata", "metrics", "cases"}`
  - `ClassificationPrediction(case_id: str, repeat: int, category: str, confidence: float | None, route: str | None, latency_ms: float, error: str | None, usage: CallUsage | None, invalid_output: bool)` — 失敗は `category="error"`、`error="timeout"`。`invalid_output` は、正規化する前の category が `CAPTURE_CATEGORIES` に無いとき True
  - `ClassificationRunResult(predictions: tuple[ClassificationPrediction, ...], metrics: dict[str, object])`
  - `async run_classification(cases: Sequence[ClassificationCase], classifier: CaptureClassifier, *, repeats: int = 1, concurrency: int = 4, clock: Callable[[], float] = time.perf_counter) -> ClassificationRunResult`
  - `render_classification_markdown(metadata: RunMetadata, metrics: Mapping[str, object]) -> str` — `## Run` の節は private な `_metadata_section` が作る
  - `hibi.evals.__main__.main(argv: Sequence[str] | None = None) -> int` — 0: 完了、2: 引数・評価データ・キーの不備、130: 中断

- [x] **Step 1: Write the failing tests**

`tests/test_eval_report.py`

```python
def test_base_url_host_drops_credentials_and_path() -> None:
    assert base_url_host("https://user:secret@api.example.com/v1") == "api.example.com"
    assert base_url_host("http://localhost:8080/v1") == "localhost:8080"
    assert base_url_host(None) is None

def test_report_paths_do_not_overwrite_an_earlier_run(tmp_path) -> None:
    started = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)
    first_md, first_json = report_paths(tmp_path, suite="classification", label="jev", started_at=started)
    assert first_md.name == "2026-12-01-classification-jev.md"
    first_md.write_text("x")
    second_md, second_json = report_paths(tmp_path, suite="classification", label="jev", started_at=started)
    assert second_md.name == "2026-12-01-classification-jev-2.md"
    assert second_json.name == "2026-12-01-classification-jev-2.json"

def test_write_report_records_the_run_metadata(tmp_path) -> None: ...
    # JSON の metadata に git_sha、git_dirty、datasets[0].sha256、model、base_url_host が入り、
    # Markdown と JSON のどちらにも "secret" が出ない

def test_llm_usage_keeps_unknown_tokens_unknown() -> None:
    usage = LlmUsage()
    usage.add(input_tokens=10, output_tokens=5)
    usage.add(input_tokens=None, output_tokens=7)
    assert (usage.calls, usage.input_tokens, usage.output_tokens) == (2, None, 12)
```

`tests/test_eval_classification.py`(分類器は test の中の stub。`text -> (category, confidence)` の dict を引き、`"TIMEOUT"` なら `ClassificationTimeoutError` を投げる。clock は呼ぶたびに 0.01 秒進む stub)

```python
async def test_run_classification_scores_routes_and_failures() -> None: ...
    # 4 ケース(shouldClarify は 3 件目だけ true):
    #   1. 正しい category、confidence 0.9
    #   2. 違う category、confidence 0.9
    #   3. 正しい category、confidence 0.5 → route は clarify
    #   4. TIMEOUT
    # metrics["accuracy"] == 0.5(失敗は不正解に数える)、metrics["failures"] == 1
    # clarify は失敗を除いた 3 件で計算し、precision == 1.0、recall == 1.0
    # predictions の順は cases の順。失敗の行は category == "error"、error == "timeout"

async def test_disputed_cases_are_left_out_of_the_metrics() -> None: ...
    # tags に "disputed" のケースは metrics の件数に入らず、metrics["disputed"] == 1

async def test_repeats_report_mean_and_std() -> None: ...
    # repeats=2 で predictions は 2 倍、metrics["accuracy_mean"] と ["accuracy_std"] がある

async def test_run_classification_limits_concurrency() -> None: ...
    # 同時実行数を数える stub。concurrency=2 なら最大 2

def test_main_writes_a_report_with_the_fake_classifier(tmp_path) -> None: ...
    # main(["classification", "--classifier", "fake", "--dataset", <2 行の tmp dataset>,
    #       "--reports-dir", str(tmp_path)]) == 0、md と json が 1 つずつできる

def test_main_stops_before_calling_on_a_broken_dataset(tmp_path, monkeypatch) -> None: ...
    # 壊れた dataset で 2 を返し、stub の分類器は呼ばれず、レポートも無い

def test_main_writes_no_report_when_interrupted(tmp_path, monkeypatch) -> None: ...
    # 分類器が KeyboardInterrupt を投げる → 130、tmp_path は空

def test_main_requires_a_jev_key(tmp_path, monkeypatch) -> None: ...
    # HIBI_JEV_API_KEY が空で --classifier jev → 2、何も呼ばない
```

- [x] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_report.py apps/api/tests/test_eval_classification.py -v`
Expected: FAIL(`ModuleNotFoundError`)

- [x] **Step 3: Implement**

**ai**(`ai/usage.py`)

- `LlmUsage`: 上の Interfaces のとおり。`add` は `calls` を 1 増やす

**evals**(`evals/report.py`)

- `git_state`: `subprocess.run(["git", ...], cwd=repo_root, check=True, capture_output=True, text=True)`
- `write_report`: 親の directory を作り、JSON は `ensure_ascii=False, indent=2`、datetime は ISO 8601
- `render_metadata_markdown`: 英語の見出し `## Run` の下に、metadata の表。`git_dirty` が true なら、その行に `uncommitted changes` と書く

**evals**(`evals/classification.py`)

- `run_classification`: `asyncio.Semaphore(concurrency)` で絞り、`asyncio.gather` で全ケース × repeats を流す。各ケースで `classify_capture(raw_text, question_version=CAPTURE_QUESTION_VERSION)` → `normalize_classification` → `decide_capture_route`。`ClassificationTimeoutError` だけを捕まえて失敗にし、他の例外は上へ流す
- 集計: `disputed` を除いたケースで、accuracy、per-label、macro-F1、混同行列(`labels` は `CAPTURE_CATEGORIES` を `shopping, reminder, expense, note, chat` の順)、clarify の `binary_scores`(失敗を除く)、calibration(失敗を除く)、tags ごとの accuracy、latency の p50 と p95、failures、disputed、`usage`(あれば `asdict`)。repeats が 2 以上なら accuracy、macro-F1、clarify の F1 を repeat ごとに出し、`_mean` と `_std` を付ける。表の詳細は全 repeat を合わせた予測で作る
- `render_classification_markdown`: 英語。`render_metadata_markdown` のあとに `## Summary`、`## Per category`、`## Confusion matrix`、`## Clarification`、`## Calibration`、`## By tag`、`## Latency and cost`

**cli**(`evals/__main__.py`)

- `argparse` の subcommand `classification`: `--classifier {fake,jev,llm}`(必須)、`--base-url`、`--model`、`--label`(既定は classifier の名前)、`--repeats`(1)、`--max-cases`、`--concurrency`(4)、`--dataset`(既定 `CLASSIFICATION_DATASET`)、`--reports-dir`(既定 `REPORTS_DIR`)
- 順番: 評価データを読む → キーを確かめる → 呼び出す回数を表示 → `asyncio.run` → レポートを書く → 2 つのパスを表示。`DatasetError` とキーの不足は stderr に出して 2。`KeyboardInterrupt` は 130 で、何も書かない
- `--classifier llm` は Task 5 で繋ぐ。この Task では「Task 5 で対応」として 2 を返す

**justfile**

```make
eval-classification *args:
    cd apps/api && uv run python -m hibi.evals classification {{args}}
```

- [x] **Step 4: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_report.py apps/api/tests/test_eval_classification.py -v`、`ruff check`、`ruff format --check`、`ty check apps/api/src`
Expected: PASS

- [x] **Step 5: baseline を取る**

Run: `just eval-classification --classifier fake` と、`HIBI_JEV_API_KEY` を設定して `just eval-classification --classifier jev`
Expected: `docs/ai/reports/` に、`classification-fake` と `classification-jev` の md と json ができる。fake は、評価データの多くを `chat 0.5` にするので、指標が低いのが正しい(仕組みの確認用)

- [x] **Step 6: Commit**

```bash
git add apps/api/src/hibi/ai/usage.py apps/api/src/hibi/evals apps/api/tests/test_eval_report.py apps/api/tests/test_eval_classification.py justfile docs/ai/reports
git commit -m "feat(evals): run the classification evaluation and write reports"
```

---

### Task 5: LLM の分類器

**Files:**

- Create: `apps/api/src/hibi/ai/llm_classifier.py`
- Modify: `apps/api/src/hibi/evals/__main__.py`
- Test: `apps/api/tests/test_llm_classifier.py`、`apps/api/tests/test_eval_classification.py`(1 件足す)

**Interfaces:**

- Consumes: `Classification`、`CallUsage`、`ClassificationTimeoutError`、`hibi.ai.metrics.record_llm_call`、Task 4 の `__main__.py`(`_invalid_argument`、`_missing_setting`(Task 4 では `_missing_key`)、`_build_metadata`、`_call_conditions`、`_build_classifier`)
- Produces:
  - `CAPTURE_LLM_CLASSIFY_PROMPT_VERSION = "capture-llm-classify-v1"`
  - `CompletionResult(content: str, input_tokens: int | None, output_tokens: int | None)`
  - `ClassificationModelClient`(Protocol): `async complete_json(self, *, text: str) -> CompletionResult`
  - `SdkClassificationClient(*, base_url: str | None = None, model: str | None = None, api_key: str | None = None)` — None の項目は設定値(`open_ai_base_url`、`open_ai_model`、`open_ai_api_key`)を使う
  - `LlmCaptureClassifier(client: ClassificationModelClient | None = None)`、`async classify_capture(self, text: str, *, question_version: str) -> Classification` — トークン数は `Classification.usage` で返す。分類器は集計を持たない(Task 4 で、集計は評価の側の `_total_usage` に寄せた)

- [x] **Step 1: Write the failing tests** in `tests/test_llm_classifier.py`(偽の client。例外の作り方は `test_llm_review_summary.py` の `_Timeout` などと同じ)

```python
async def test_reads_a_valid_json_output() -> None: ...
    # '{"category":"shopping","confidence":0.82,"urgency":0.3}' →
    # Classification(category="shopping", confidence=Decimal("0.82"), urgency_score=0.3,
    #                question_version="capture-classify-v1")

async def test_invalid_output_becomes_unknown_and_keeps_the_usage() -> None: ...
    # "not json"、'{"category":"shopping"}'、confidence 1.5 の 3 通り →
    # category "unknown"、confidence Decimal("0")、urgency_score 0.0。トークンは使ったので、
    # usage は CompletionResult のまま残る。invalid の件数は run_classification が
    # 「category が CAPTURE_CATEGORIES に無い」で数えるので、分類器は数えない

async def test_provider_failures_become_classification_timeout() -> None: ...
    # APITimeoutError、APIConnectionError、RateLimitError、InternalServerError → ClassificationTimeoutError

async def test_records_tokens_and_llm_calls() -> None: ...
    # CompletionResult(input_tokens=120, output_tokens=15) → result.usage == CallUsage(120, 15)、
    # llm_call_count() == 1

async def test_missing_usage_from_a_local_server_does_not_crash() -> None: ...
    # input_tokens=None, output_tokens=None → 正しい Classification、
    # result.usage == CallUsage(None, None)(0 にしない)

def test_sdk_client_sends_temperature_zero_and_json_mode(monkeypatch) -> None: ...
    # AsyncOpenAI を偽物に替え、create の kwargs に temperature=0、
    # response_format={"type": "json_object"}、引数の model が入る。system の文に "JSON" が入る
```

`tests/test_eval_classification.py` に足す(Task 4 の `test_main_rejects_the_llm_classifier_until_task_5` は消す。下の 1 件目の後半「--base-url も key も無ければ 2」が置き換える):

```python
def test_main_allows_a_local_llm_without_a_key(tmp_path, monkeypatch) -> None: ...
    # --classifier llm --base-url http://localhost:8080/v1 --model m で、HIBI_OPEN_AI_API_KEY が空でも 2 にならない
    # (SdkClassificationClient を偽物に替える)。--base-url も key も無ければ 2

def test_main_records_the_llm_endpoint_from_the_settings(tmp_path, monkeypatch) -> None: ...
    # --base-url を省き、HIBI_OPEN_AI_BASE_URL=https://user:secret@api.example.com/v1 と
    # HIBI_OPEN_AI_API_KEY を設定 → metadata の base_url_host == "api.example.com"、
    # model は設定値、temperature == 0.0、prompt_version == CAPTURE_LLM_CLASSIFY_PROMPT_VERSION。
    # レポートに "secret" とキーが出ない

def test_main_runs_one_call_at_a_time_against_a_local_server_by_default(...) -> None: ...
    # --base-url(と --model)あり → concurrency 1、無し → 4、--concurrency 3 を指定 → 3

def test_main_leaves_the_host_empty_when_no_endpoint_is_configured(...) -> None: ...
    # --base-url も設定の URL も空 → 0 で終わり、base_url_host は None(空の文字列で ValueError にしない)

def test_main_requires_a_model_with_a_base_url(...) -> None: ...
    # --base-url ありで --model が無い → 2。設定の HIBI_OPEN_AI_MODEL があっても同じ。stderr に "--model"。
    # 評価データのパスは存在しない。引数だけの確認なので、評価データを読む前に止まる(分類器は作らない)

def test_main_requires_a_model_without_a_base_url(...) -> None: ...
    # --base-url も --model も無く、HIBI_OPEN_AI_MODEL も空 → 2。stderr に "--model" と "HIBI_OPEN_AI_MODEL"

def test_main_prefers_the_given_model_over_the_settings(...) -> None: ...
    # --base-url が無く、--model given-model と HIBI_OPEN_AI_MODEL=settings-model → metadata の model は given-model
```

- CLI のテストは `cli.SdkClassificationClient` を差し替える。`__main__.py` は `from hibi.ai.llm_classifier import LlmCaptureClassifier, SdkClassificationClient` と名前で import し、`_build_classifier` は `SdkClassificationClient(base_url=args.base_url, model=args.model)` とキーワードで渡す(None でも渡す)
- `tests/test_llm_classifier.py` は、他に次を確かめる: 許可外の category はそのまま返す(直すのは `normalize_classification`)、余分な項目は無視する、`ClassificationTimeoutError` は呼び出しを数えてから投げ直す、400 などはそのまま投げる、`base_url` と `model` は引数を優先し無ければ設定値、キーが空なら `"local"`、`completion.usage` の `prompt_tokens` と `completion_tokens` を読む、本文が無ければ空の文字列

- [x] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_llm_classifier.py -v`
Expected: FAIL(`ModuleNotFoundError: hibi.ai.llm_classifier`)

- [x] **Step 3: Implement**

**ai**(`ai/llm_classifier.py`)

- system の文(この文で版を固定する。変えたら版を上げる):

```text
次の一文を、許可された category のどれか 1 つに分類する。
shopping: 買う、注文する、在庫を補う
reminder: 時刻や日付を伴う予定、想起
expense: 金額を伴う支出の記録
note: 後で読む、保管する情報
chat: 会話、感想、上のどれにも決まらない雑談
confidence は、選んだ category が正しい確率の自己評価を 0 から 1 で書く。
urgency は、この一文の緊急度を 0 から 1 で書く。
返答は {"category":"...","confidence":0.0,"urgency":0.0} の形の JSON だけにする。
```

- `SdkClassificationClient.complete_json`: `AsyncOpenAI(api_key=..., base_url=..., timeout=open_ai_timeout_seconds, max_retries=0)`。`temperature=0`、`response_format={"type": "json_object"}`。`completion.usage` が無ければトークンは None。4 つの例外を `ClassificationTimeoutError` にする。api_key が空のときは `"local"` を渡す(手元のサーバーはキーを見ない)
- `LlmCaptureClassifier.classify_capture`: `record_llm_call()` → `complete_json` → Pydantic(`category: str`、`confidence: float = Field(ge=0, le=1)`、`urgency: float = Field(ge=0, le=1)`、`extra="ignore"`)で読む。`json.JSONDecodeError` と `ValidationError` は `category="unknown"`、`confidence=Decimal("0")`、`urgency_score=0.0`。confidence は `Decimal(str(value))`。どの場合も `usage=CallUsage(completion.input_tokens, completion.output_tokens)` を付ける(読めない出力でも、トークンは使っている)
- `factory.py` には繋がない

**cli**(`evals/__main__.py`)

- `_invalid_argument` の「llm はまだ使えない」を外す
- `_invalid_argument`(引数だけで分かる確認): `--classifier llm` で `--base-url` があるのに `--model` が無ければ理由を返す(2)。**理由:** 設定の `HIBI_OPEN_AI_MODEL` は既定の API のモデル名。手元のサーバーに送ると、サーバーが拒否するか、レポートの `model` に、実際に答えたモデルとは違う名前が残る。黙って誤った記録になるのが一番避けたいので、`--base-url` には `--model` を必須にする。この確認は llm のときだけ(fake と jev は `--base-url` と `--model` を使わない)
- `_missing_key` を `_missing_setting` に改名する(キーだけでなくモデルも見るため): `--classifier llm` で、`--base-url` が無いとき、`HIBI_OPEN_AI_API_KEY` が無ければ理由を返す。次に、`--model` も `HIBI_OPEN_AI_MODEL` も無ければ理由を返す(2。空のモデル名で呼ぶと、API が 400 で拒否し、最初の 1 件で止まるため)。キーの確認を先に置く
- エラーメッセージ(stderr。英語。何が足りないかと、どう直すかを書く): `--model is required with --base-url; HIBI_OPEN_AI_MODEL names the default API's model, not this server's`、`HIBI_OPEN_AI_API_KEY is required for --classifier llm unless --base-url is given`、`--model or HIBI_OPEN_AI_MODEL is required for --classifier llm`
- `_build_classifier`: `LlmCaptureClassifier(SdkClassificationClient(base_url=args.base_url, model=args.model))`。分類器の名前は定数(`_CLASSIFIER_*`)にしてあるので、`if / elif` で比べる。`match` の `case` に名前だけを書くと、値との比較ではなく、どんな値でも受ける書き方(capture pattern)になるため
- `_call_conditions`(llm。分類器ごとに変わる 4 項目を `_CallConditions` で返す): `model` は `args.model or settings.open_ai_model`(`--base-url` があるときは `--model` が必須なので、設定のモデルに落ちるのは `--base-url` が無いときだけ)、`base_url_host` は `base_url_host(args.base_url or settings.open_ai_base_url or None)`、`prompt_version` は `CAPTURE_LLM_CLASSIFY_PROMPT_VERSION`、`temperature` は 0.0
  - **base URL を設定値からも取る理由:** `--base-url` を省くと、`SdkClassificationClient` は設定の `open_ai_base_url` を呼ぶ。`args.base_url` だけを見ると、実際に呼んだ接続先があるのにレポートが `-` になり、どの API で測ったかが残らない。`or None` は、設定の既定値の空文字を「指定なし」にそろえるため
  - jev と fake は今のまま(`args.base_url` は None なので `-`)
- `--concurrency` を指定しなければ、`--base-url` があるときは 1(手元のサーバーは並べても速くならず、メモリを使う)。parser の既定を `None` にして main で決める(`--base-url` があれば 1、無ければ 4)。決めた値を `run_classification` に渡す。`_invalid_argument` の `args.concurrency < 1` は、None だと `TypeError` になるので `is not None` を先に確かめる(`--max-cases` と同じ形)

- [x] **Step 4: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests/test_llm_classifier.py apps/api/tests/test_eval_classification.py -v`、`ruff check`、`ty check apps/api/src`
Expected: PASS

- [x] **Step 5: 商用の LLM と、手元のモデルで run する**

1. 商用: `just eval-classification --classifier llm --label openai-<model>`(設定値の model)
2. 手元: `uv tool run --from mlx-lm mlx_lm.server --model mlx-community/Qwen2.5-7B-Instruct-4bit --port 8080` を別の端末で起動し、`just eval-classification --classifier llm --base-url http://localhost:8080/v1 --model mlx-community/Qwen2.5-7B-Instruct-4bit --label local-qwen2.5-7b`。最初に `--max-cases 5` で 1 件あたりの時間を確かめる

Expected: 2 つのレポートができる。手元のモデルの usage が「unknown」でも、指標は出る

- [x] **Step 6: Commit**

```bash
git add apps/api/src/hibi/ai/llm_classifier.py apps/api/src/hibi/evals/__main__.py apps/api/tests/test_llm_classifier.py apps/api/tests/test_eval_classification.py docs/ai/reports
git commit -m "feat(ai): add an LLM capture classifier for evaluation"
```

---

### Task 6: hybrid 検索

**Files:**

- Modify: `apps/api/src/hibi/modules/captures/search.py`、`constants.py`、`types.py`、`service.py`、`router.py`、`packages/api-client/src/generated/*`(`just openapi`)
- Test: `apps/api/tests/test_capture_search.py`、`apps/api/tests/test_capture_search_service.py`、`apps/api/tests/test_capture_api.py`

**Interfaces:**

- Consumes: 既存の `rank_capture_by_keyword`、`rank_captures_by_semantic`、`SearchDocument`、`TextEmbedder`
- Produces:
  - `RRF_K = 60`
  - `async rank_captures_by_hybrid(documents: Sequence[SearchDocument], *, user_id: UUID, query: str, embedder: TextEmbedder) -> list[UUID]`
  - `CAPTURE_SEARCH_MODE_HYBRID = "hybrid"`、`CaptureSearchMode = Literal["keyword", "semantic", "hybrid"]`(どちらも `constants.py`。`d3c9b17` で、検索の mode の定数は `types.py` から `constants.py` に移っている)

- [x] **Step 1: Write the failing tests**

`tests/test_capture_search.py`(質問の embedding は、test の中の `_StubEmbedder` が dict で返す。文書の embedding は `_vector_document(..., vector)` で直接持たせる。点は `1 / (60 + 順位)`)

```python
async def test_hybrid_puts_a_document_found_by_both_methods_first() -> None: ...
    # 質問「牛乳」、stub の質問ベクトル (1, 0)
    # A「牛乳を買う」(0.6, 0.8): keyword 1 位、semantic 2 位
    # B「ミルクを買う」(1, 0): semantic 1 位だけ
    # C「パンを買う」(0, 1): どちらにも出ない(類似度 0)
    # → [A, B]。A = 1/61 + 1/62 > B = 1/61

async def test_hybrid_breaks_ties_by_capture_id() -> None: ...
    # keyword だけの 1 位 UUID(int=5) と、semantic だけの 1 位 UUID(int=3) → [UUID(int=3), UUID(int=5)]

async def test_hybrid_ignores_other_users_and_unfinished_captures() -> None: ...
    # 他人の行と pending の行は、どちらの方法でも除かれ、本人の完了済みだけが残る

async def test_hybrid_keeps_the_semantic_order_when_the_keyword_finds_nothing() -> None: ...
    # 質問「ミルク」と同じ語の文書が無い → semantic の順がそのまま残る。
    # capture_id の順とは逆(10 が遠く、20 が近い)にして、tie の並びと区別する → [20, 10]

async def test_hybrid_still_finds_a_document_without_an_embedding() -> None: ...
    # embedding が無い行(job が終わっていない、または失敗)も、語が重なれば keyword で見つかる

async def test_hybrid_returns_nothing_when_neither_method_matches() -> None: ...
```

`tests/test_capture_search_service.py`:

- `test_hybrid_search_returns_the_captures_found_by_either_method`: 質問「ミルク」。「牛乳を買う」は意味だけ、「ミルクを買う」は語だけで見つかる(keyword だけなら後者、semantic だけなら前者だけ)。点は同じ 1/61 なので、capture_id の順 `[_MILK_ID, _MILK_WORD_ID]`
- 既存の `test_search_skips_unfinished_captures` と `test_search_skips_other_owners` の mode の parametrize に hybrid を足す

`tests/test_capture_api.py`: `test_search_captures_passes_the_hybrid_mode`(`mode=hybrid` が 200 で、service に `"hybrid"` が渡る)。`mode=other` が 422 になることは、既存の `bad_mode`(`bogus`)が確かめている

- [x] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_capture_search.py apps/api/tests/test_capture_search_service.py apps/api/tests/test_capture_api.py -v -k hybrid`
Expected: FAIL(`ImportError: rank_captures_by_hybrid`)

- [x] **Step 3: Implement**

**domain**(`modules/captures/search.py`)

- `rank_captures_by_hybrid`: 2 つの既存関数を呼び、それぞれの順位 `r`(1 始まり)から `1 / (RRF_K + r)` を足し合わせる。`(-score, capture_id)` で並べる。他人の行、未完了の行、類似度 0 の除外は既存関数に任せる
- docstring に、RRF の式と、片方だけに出た文書も残る理由を書く

**types / service / router**

- `constants.py`: `CAPTURE_SEARCH_MODE_HYBRID`、`CaptureSearchMode` に `"hybrid"`。`types.py`: `SearchCapturesQuery` の docstring も 3 つにする
- `service.py`: `search_captures` の分岐に hybrid を足す
- `router.py`: 既定は `keyword` のまま。docstring に「mode=hybrid は両方の順位をまとめる」と足す。`just openapi` で再生成する

- [x] **Step 4: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests -v -k "search or hybrid"`、`ruff check`、`ty check apps/api/src`、`just openapi`、`corepack pnpm typecheck`
Expected: PASS。生成物の差分は `mode` の enum に `hybrid` が増えるだけ

- [x] **Step 5: Commit**

```bash
git add apps/api/src/hibi/modules/captures apps/api/tests packages/api-client/src/generated
git commit -m "feat(search): add hybrid search with reciprocal rank fusion"
```

---

### Task 7: 検索の評価データと run

**Files:**

- Create: `docs/ai/evals/capture-search-corpus-v1.jsonl`、`docs/ai/evals/capture-search-queries-v1.jsonl`、`apps/api/src/hibi/evals/search.py`
- Modify: `apps/api/src/hibi/ai/provider_embedder.py`、`apps/api/src/hibi/modules/captures/constants.py`、`apps/api/src/hibi/evals/report.py`、`apps/api/src/hibi/evals/__main__.py`、`justfile`
- Test: `apps/api/tests/test_eval_search.py`、`apps/api/tests/test_provider_embedder.py`、`apps/api/tests/test_eval_datasets.py`

**Interfaces:**

- Consumes: Task 1 の `load_search_dataset`、Task 3 の指標、Task 4 の report、Task 6 の `rank_captures_by_hybrid` と既存の 2 関数
- Produces:
  - `ProviderTextEmbedder(client: EmbeddingModelClient | None = None, *, dimensions: int = CAPTURE_EMBED_DIMENSIONS)`
  - `CAPTURE_SEARCH_MODES: tuple[str, ...] = get_args(CaptureSearchMode)`(`modules/captures/constants.py`。Literal のすぐ下)。`evals/search.py` が質問を流す mode の順に、`report.py` が表の行に使う。2 つの module が使い、`report.py` と `search.py` は import し合えないので、本番の module の側に置く
  - `QueryResult(query_id: str, mode: str, ranked_doc_ids: tuple[str, ...], latency_ms: float)`
  - `SearchRunResult(results: tuple[QueryResult, ...], metrics: dict[str, object])`
  - `async run_search(corpus: Sequence[SearchDocumentCase], queries: Sequence[SearchQueryCase], *, embedder: TextEmbedder, clock: Callable[[], float] = time.perf_counter) -> SearchRunResult`
  - `report.py` に足す(レポートを作る関数は `report.py` にまとめる。分類と同じく、型ではなく metrics の dict を受け取り、`report.py` と `search.py` が import し合わないようにする):
    - `render_search_markdown(metadata: RunMetadata, metrics: Mapping[str, object]) -> str`
    - `write_search_report(*, metadata: RunMetadata, metrics: Mapping[str, object], cases: Sequence[Mapping[str, object]], reports_dir: Path) -> tuple[Path, Path]`
  - `run_search` の `metrics`: `documents`(corpus の件数)、`queries`(指標に入れた質問の数)、`disputed`、mode ごと(`keyword`、`semantic`、`hybrid`)に `recall_at_5`、`recall_at_10`、`mrr`、`ndcg_at_5`、`latency_p50_ms`、`latency_p95_ms`、`by_tag`(tag → `{"recall_at_5", "queries"}`。tag は名前の順。質問が持つ tag のすべてに数える)
  - `run_search` の `results`: 質問の順に、その中で `CAPTURE_SEARCH_MODES` の順。`ranked_doc_ids` は、見つかった文書の全件(doc_id の並び)。何も見つからなければ空の tuple

- [x] **Step 1: Write the failing tests**

`tests/test_provider_embedder.py` に足す:

```python
async def test_provider_embedder_uses_the_requested_dimensions() -> None: ...
    # dimensions=256 → client に 256 が渡り、Embedding.dimensions == 256、len(vector) == 256
async def test_provider_embedder_rejects_a_vector_of_another_length_than_requested() -> None: ...
    # 256 を求めたのに 8 次元が返る → EmbeddingProviderError
```

`tests/test_eval_search.py`(`_StubEmbedder` が本文ごとの固定ベクトルを返す。文書 4 件、質問 2 件。`_Clock` は呼ぶたびに 0.01 秒進み、`advance` で任意の秒数も進められる)

- 質問「牛乳」(正解 doc-001、tag exact): keyword は doc-001 だけ。semantic は doc-001、doc-004、doc-003
- 質問「ミルク」(正解 doc-001 と doc-004、tag synonym と notation): keyword は doc-004 だけ(語が重なる)。semantic は doc-001、doc-004、doc-003。hybrid は doc-004、doc-001、doc-003

```python
def test_the_search_modes_match_the_production_modes() -> None: ...
    # (test_capture_search.py) CAPTURE_SEARCH_MODES が、3 つの CAPTURE_SEARCH_MODE_* と同じ順で等しい

async def test_run_search_scores_every_mode() -> None: ...
    # keyword: recall_at_5 = (1 + 0.5) / 2、mrr = 1、ndcg_at_5 = (1 + 1 / (1 + 1 / log2(3))) / 2。
    # semantic と hybrid は、すべて 1.0。documents 4、queries 2、disputed 0。`dimensions` は metrics に無い

async def test_run_search_scores_the_queries_by_tag() -> None: ...
    # 2 つの tag を持つ質問は、それぞれの tag に数える。tag は名前の順 (exact、notation、synonym)

async def test_run_search_returns_every_query_for_every_mode() -> None: ...
    # 質問の順に mode の順。ranked_doc_ids は doc_id の並び (UUID は外に出さない)

async def test_run_search_embeds_the_corpus_once() -> None: ...
    # 文書は 1 回ずつ、質問は semantic と hybrid で 2 回ずつ。計 4 + 2 * 2 回

async def test_run_search_counts_the_query_embedding_in_the_latency() -> None: ...
    # embedding 1 回に 0.1 秒。keyword 10 ms、semantic と hybrid は 110 ms。文書の embedding は入れない

async def test_run_search_leaves_disputed_queries_out_of_the_metrics() -> None: ...
    # 正解を外す disputed の質問を足しても、指標と by_tag は変わらない。results には残る

async def test_run_search_scores_an_empty_ranking_as_zero() -> None: ...
    # keyword が何も見つけない質問は、飛ばさず 0 点で平均に入れる

async def test_render_search_markdown_compares_the_modes() -> None: ...
    # 見出しは ## Run、## Comparison、## By tag、## Latency の順。
    # "| Mode | Recall@5 | Recall@10 | MRR | nDCG@5 |"、"| keyword | 0.750 | 0.750 | 1.000 | 0.807 |"、
    # "| Tag | Queries | keyword | semantic | hybrid |"、"| synonym | 1 | 0.500 | 1.000 | 1.000 |"、
    # "| Mode | p50 | p95 |"、"| keyword | 10.0 ms | 10.0 ms |"

def test_main_writes_a_search_report_with_the_fake_embedder(tmp_path, capsys) -> None: ...
    # label は fake-8d、model と base_url_host は None、datasets は corpus と queries の 2 件の sha256、
    # metadata.dimensions は 8 (metrics には無い)、cases は質問 x mode の件数 (キーは query_id、mode、ranked_doc_ids、latency_ms)。
    # 「ミルク」は fake の固定ベクトルで semantic が見つけ、keyword 0.5 に対し hybrid 1.0。パスは stdout

def test_main_requires_the_embedding_key_for_the_provider_embedder(...) -> None: ...
    # HIBI_OPEN_AI_EMBEDDING_API_KEY が空 → 2。embedder は作らない

def test_main_passes_the_dimensions_to_the_provider_embedder(...) -> None: ...
    # --dimensions 256 → ProviderTextEmbedder(dimensions=256)。label は provider-256d、model は設定値、
    # base_url_host は設定の URL の host だけ。レポートに認証情報とキーが出ない

def test_main_defaults_the_provider_dimensions_to_the_production_ones(...) -> None: ...
    # --dimensions を省く → ProviderTextEmbedder(dimensions=8)

def test_main_rejects_unusable_dimensions_before_reading_anything(...) -> None: ...
    # fake に --dimensions を付ける、provider に --dimensions 0 → 2。corpus のパスは存在しない (読む前に止まる)

def test_main_stops_before_embedding_on_a_broken_search_dataset(...) -> None: ...
    # 正解が corpus に無い → 2、stderr に queries のファイル名。embedder は作らない
```

`tests/test_eval_datasets.py` に足す(評価データのファイルは、Step 3 で作った):

```python
def test_the_committed_search_dataset_is_valid() -> None: ...
    # corpus 60 件以上、queries 30 件以上、tag に exact、synonym、paraphrase、notation がすべて出る
def test_the_committed_search_queries_cover_each_kind() -> None: ...
    # disputed を除いて、4 つの tag がそれぞれ 6 件以上
def test_the_committed_search_queries_use_only_known_tags() -> None: ...
    # tag は 4 つと disputed だけ (綴りの違いで、tag ごとの集計が割れるのを防ぐ)
```

- [x] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_search.py apps/api/tests/test_provider_embedder.py -v`
Expected: FAIL(`ModuleNotFoundError: hibi.evals.search`、`TypeError: dimensions`)

- [x] **Step 3: 評価データの案を Claude が作り、ユーザーが確定する**

- 文書 60〜70 件(5 つの category にまたがる、実際に記録しそうな本文)、ID は `doc-001` から
- 質問 30〜35 件。`exact`、`synonym`(牛乳とミルク)、`paraphrase`(意味だけ近い)、`notation`(かなとカナ、全角と半角)をそれぞれ 6 件以上

- [x] **Step 4: Implement**

**ai**(`ai/provider_embedder.py`)

- `dimensions` を受け、client への引数、長さの確認、`Embedding.dimensions` に使う。既定は `CAPTURE_EMBED_DIMENSIONS` なので、本番の動きは変わらない

**evals**(`evals/search.py`)

- 文書は `SearchDocument(capture_id=uuid5(NAMESPACE_URL, doc_id), user_id=UUID(int=1), status=CAPTURE_STATUS_COMPLETED, text=..., embedding=...)` にする。embedding は run の最初に 1 件ずつ作る。UUID から doc_id へ戻す dict を持つ
- 質問ごと、mode ごとに順位付けの関数を呼び、`clock` で latency を測る(semantic と hybrid は質問の embedding を含む)
- mode ごとに Recall@5、Recall@10、MRR、nDCG@5、tags ごとの Recall@5、latency の p50 と p95。`disputed` の質問は外す
- `render_search_markdown` と `write_search_report` は `report.py` に置く(上の Interfaces)。英語。`## Run`、`## Comparison`(mode を行にした 1 つの表)、`## By tag`(tag を行、mode を列にした Recall@5)、`## Latency`(mode ごとの p50 と p95)

**cli**(`evals/__main__.py`)

- subcommand `search`: `--embedder {fake,provider}`(必須)、`--dimensions`(provider だけ。省くと 8。fake に付けるか、1 未満なら、評価データを読む前に 2)、`--label`(既定 `<embedder>-<dimensions>d`。fake は 8)、`--corpus`、`--queries`、`--reports-dir`。`provider` は `HIBI_OPEN_AI_EMBEDDING_API_KEY` が無ければ 2。`__main__.py` は `ProviderTextEmbedder` を名前で import し(テストが `cli.ProviderTextEmbedder` を差し替える)、`dimensions=` をキーワードで渡す。metadata は fake が model、base_url_host、prompt_version、temperature すべて None。provider は model が `HIBI_OPEN_AI_EMBEDDING_MODEL`、base_url_host が `HIBI_OPEN_AI_EMBEDDING_BASE_URL` の host(空なら None)。`datasets` は corpus、queries の順の 2 件。順番は分類の CLI と同じ(引数 → 評価データ → キー → metadata → embedding)

**justfile**

```make
eval-search *args:
    cd apps/api && uv run python -m hibi.evals search {{args}}
```

- [x] **Step 5: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_search.py apps/api/tests/test_provider_embedder.py apps/api/tests/test_eval_datasets.py -v`、`ruff check`、`ty check apps/api/src`
Expected: PASS

- [x] **Step 6: run する**

Run: `just eval-search --embedder fake`、`just eval-search --embedder provider`(本番と同じ 8 次元)、`just eval-search --embedder provider --dimensions 256`
Expected: 3 つのレポート。8 次元と 256 次元の semantic の差が、本番の次元を見直すかの材料になる

- [x] **Step 7: Commit**

```bash
git add docs/ai/evals/capture-search-*.jsonl apps/api/src/hibi/evals/search.py apps/api/src/hibi/evals/__main__.py apps/api/src/hibi/ai/provider_embedder.py apps/api/tests justfile docs/ai/reports
git commit -m "feat(evals): compare keyword, semantic and hybrid search"
```

---

### Task 8: 判断の記録と全ゲート

**Files:**

- Modify: `docs/architecture/30-week10-5-evaluation-and-hybrid-search.md`、`docs/architecture/11-implementation-schedule.md`

- [x] **Step 1: 結果を spec の末尾に記録する**

`## 結果と判断` の節を足す。

- 分類: Jev、商用の LLM、手元のモデルの accuracy、macro-F1、clarify の F1、p50 latency、トークン数の表と、レポートへのリンク。calibration から見て、閾値 0.70 が妥当か
- 検索: 3 方式の Recall@5、MRR、p50 の表。spec の規則(hybrid の MRR と Recall@5 が、どちらも 2 方式以上)で、既定を hybrid に変えるかの結論。変える場合は、画面の整理の作業で行うと書く
- embedding の次元: 8 次元と 256 次元の semantic の差と、本番の次元を見直すかの提案(見直すなら、migration を伴う別の作業)
- keyword の語の分け方: 改善前の数字(notation の質問の keyword の結果)を記録し、Task 9 で改善することを書く。改善後の数字は、Task 9 の最後に、この節へ追記する

- [x] **Step 2: Run every gate**

Run: `uv run --project apps/api ruff format --check apps/api/src apps/api/tests scripts`、`ruff check`(同じ範囲)、`ty check apps/api/src`、`uv run --project apps/api pytest apps/api/tests`、`corepack pnpm typecheck && corepack pnpm lint && corepack pnpm test && corepack pnpm build`、`just openapi` で差分が出ない
Expected: すべて GREEN(`test_auth_supabase_local.py` の 2 件は既存の失敗)。build のあと `git checkout apps/web/next-env.d.ts`

- [x] **Step 3: Commit**

```bash
git add docs/architecture/30-week10-5-evaluation-and-hybrid-search.md docs/architecture/11-implementation-schedule.md
git commit -m "docs: record the week 10.5 evaluation results"
```

---

### Task 9: keyword の語の分け方の改善(Task 8 の後)

Task 7 の評価で、keyword 検索が、書き方の違いと英字を扱えないことが分かった。notation の質問と、keyword の結果を根拠に直す。**直す前の baseline を、Task 7 と Task 8 で記録してから**行う。先に直すと、直す前の数字が残らず、改善を示せなくなる。

**進め方:** 2 つの段階に分ける。**A(Step 1 から 6)を先に行い、B(Step 7)は、A の結果を見てから行うかを決める。** B の効果は、評価データでは 1 問(`こーひー`)だけで、その 1 問のために評価データが作られたように見えるのを避けるため。A と B は別の commit にし、それぞれの効果を、別々に測れるようにする。

- **A:** 表記をそろえる(NFKC と小文字化)。半角カナ、全角の数字と英字を直し、英字を語にする。保存した索引は無いので、移行は要らない
- **B(条件つき):** ひらがなをカタカナにそろえる。A の後で、keyword の notation がまだ弱く、実際の入力で必要だと判断したときだけ行う

**Files:**

- Modify: `apps/api/src/hibi/ai/tokens.py`
- Test: `apps/api/tests/test_tokens.py`(新規)、`apps/api/tests/test_capture_search.py`
- Modify: `docs/architecture/30-week10-5-evaluation-and-hybrid-search.md`(`## 結果と判断` に、改善後の数字を追記)

**Interfaces:**

- Consumes: Task 7 の baseline のレポート(改善前)、Task 8 の `## 結果と判断`
- Produces: `tokenize_text(text: str) -> list[str]`(シグネチャは変えない)。語の分け方は次のとおり
  - 先に `unicodedata.normalize("NFKC", text).casefold()` で、表記をそろえる(半角カナは全角に、全角の数字と英字は半角に、英字は小文字になる)
  - 語は、ひらがな、カタカナ(長音を含む)、漢字、英字(a から z)、数字の、それぞれの連なり

- [x] **Step 1: Write the failing tests**

`tests/test_tokens.py`:

```python
def test_tokenize_text_keeps_the_existing_splits() -> None: ...
    # "牛乳を買う" → ["牛乳", "を", "買", "う"]、"ランチ 1200 円" → ["ランチ", "1200", "円"]
def test_tokenize_text_folds_half_width_katakana() -> None: ...
    # "ﾗﾝﾁ" → ["ランチ"]
def test_tokenize_text_folds_full_width_digits_and_letters() -> None: ...
    # "１２００円" → ["1200", "円"]、"ＳＵＩＣＡ" → ["suica"]
def test_tokenize_text_makes_latin_words_searchable() -> None: ...
    # "Suicaに3000円チャージ" → ["suica", "に", "3000", "円", "チャージ"]
def test_tokenize_text_splits_a_hyphenated_word() -> None: ...
    # "Wi-Fi のパスワード" → ["wi", "fi", "の", "パスワード"]。既知の限界: 「wifi」とは一致しない
```

`tests/test_capture_search.py` に足す:

```python
def test_keyword_search_finds_a_latin_word_in_any_case_and_width() -> None: ...
    # 本文「Suicaに3000円チャージ」を、「suica」「SUICA」「ＳＵＩＣＡ」で引くと見つかる
def test_keyword_search_finds_half_width_katakana() -> None: ...
    # 本文「ランチ 1200 円」を、「ﾗﾝﾁ」で引くと見つかる
```

- [x] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_tokens.py apps/api/tests/test_capture_search.py -v -k "tokenize or latin or half_width"`
Expected: FAIL

- [x] **Step 3: Implement**

- `tokenize_text` の先頭で NFKC と casefold をかけ、パターンに `[a-z]+` を足す
- docstring に、なぜ正規化するか(表記ゆれ)と、直せない限界を書く: 読みと漢字(`ぎゅうにゅう` と `牛乳`)、別の言葉(`スイカ` と `Suica`、`珈琲` と `コーヒー`)、ハイフンで分かれる語(`Wi-Fi`)、漢字の連なりが 1 語になること(`医者` と `歯医者`)。これらは semantic 検索が受け持つ
- `FakeTextEmbedder` の hash のベクトルも `tokenize_text` を使う。全テストを流し、fake のベクトルに依存するテストが変わっていないか確かめる(英字と全角を含まない文は、分け方が変わらないので、通常は変わらない)

- [x] **Step 4: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests -v`、`ruff check`、`ty check apps/api/src`
Expected: PASS

- [ ] **Step 5: 改善後を測る**

Run: まず `just eval-search --embedder fake --reports-dir /tmp/hibi-smoke` で、keyword の数字だけを、API を呼ばずに確かめる(keyword は embedder に依存しない)。次に、commit してから、Task 7 の baseline と同じ条件の `just eval-search --embedder provider` と `--dimensions 256`(label は `provider-8d-tokens`、`provider-256d-tokens` など、別の名前)
Expected: notation の質問のうち、`ﾗﾝﾁ`(q-028)と `１２００円`(q-029)の keyword の結果が改善する。`ワイファイ`、`スイカ`、`珈琲`、`ぎゅうにゅう` は、別の言葉や読みなので、変わらない。英字を含む質問は、評価データ v1 に無いので、数字には出ない(単体テストで確かめる)。英字の質問も測りたいときは、v1 を残したまま、v2 のファイルを足す

- [ ] **Step 6: Commit と記録**

```bash
git add apps/api/src/hibi/ai/tokens.py apps/api/tests docs/ai/reports
git commit -m "feat(search): normalize notation before splitting words"
```

改善前と改善後の、notation の keyword と hybrid の数字を、`## 結果と判断` に追記して、別に commit する(`docs: record the effect of the tokenizer change`)。追記には、B を行うかの判断(行う、または見送る)と、その理由も書く。

- [ ] **Step 7: B を行うか決める(条件つき)**

Step 5 と 6 の結果を見て、次のどちらかにする。判断は、`## 結果と判断` に書く。

- **見送る:** keyword の notation が十分に上がった、または仮名の違いが実際の入力で起きにくいと判断したとき。理由を書いて終える
- **行う:** `tokenize_text` で、語に分けたあとの、ひらがなの語をカタカナにする。**分ける前にそろえない。** 先にそろえると、ひらがなとカタカナの連なりが 1 つの語につながり、語の境目が変わる。テストを足し(`test_tokens.py` に、`こーひー` が `コーヒー` と一致すること、既存の分け方が変わらないこと)、A と同じ手順(fake で keyword を確かめ、commit し、provider の 8 次元と 256 次元を測る。label は `-kana` など)で測り、結果を追記する

B の commit は、`feat(search): fold hiragana into katakana when splitting words` とする。

---

## 判断メモ

- **評価データを新しいファイルにする理由:** `capture-route-v1.jsonl` は、fake の分類器が本文から答えを引く表で、Week 5 からのテストが依存している。評価のために書き換えると、fake の動きとテストが変わる。
- **失敗を不正解に数える理由:** 利用者から見ると、timeout も分類の失敗も、同じく「正しく仕分けられなかった」になる。一方、clarify と calibration は、モデルの判断の質を見る指標なので、判断が無い失敗は除く。
- **手元のモデルではキーを要らなくする理由:** `mlx_lm.server` や `llama-server` は、キーを確かめない。`--base-url` を指定したときだけ、キーが空でも動かす。
- **トークン数の「不明」を 0 にしない理由:** 手元のサーバーは usage を返さないことがある。0 と書くと、費用が 0 だと誤読される。
- **embedding の次元を、評価でだけ変えられるようにした理由(spec への追記):** 本番の `vector(8)` は、Week 8 で fake と揃えるために決めた値で、実際のモデルの品質には小さい。DB を変えずに、まず差を測る。
- **要確認(spec で決めた前提):** 評価データの件数(60 件、文書 60 件、質問 30 件)、hybrid を既定にする規則、レポートを英語にすること。
