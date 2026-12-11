# 検索の既定を hybrid にして、重みを決める Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 検索の既定の方式を hybrid にする。重みは、固有名詞の質問を足した評価データで確かめてから決める。画面から、方式の選択(ラジオボタン)を外す。

**Architecture:** (1) 評価データに、固有名詞の文書と質問を足す(v2)。(2) hybrid の RRF に、`rrf_k` と `keyword_weight` を引数として足す(既定の値は、今と同じ `60` と `1.0` で、既存の結果は変わらない)。(3) 評価の runner に、この 2 つを渡すオプションを足す。(4) 実 provider で、設定を変えて測り、あらかじめ決めた基準で、設定を選ぶ。(5) 選んだ値を定数にして、API の `mode` の既定を `hybrid` にする。(6) web から、方式の選択と `mode` の扱いを外す。

**Tech Stack:** Python 3.14、pytest、評価の runner(`python -m misura.evals search`。名前の切り替えの前は `hibi.evals`)、Next.js、Vitest、生成される API クライアント。

**Spec:** `docs/architecture/34-week10-6-rename-ui-and-sso.md` の「検索の既定」。判断の理由は `docs/architecture/32-week10-5-screen-structure.md` の「検索の既定の方式」。評価の数字は `docs/architecture/30-week10-5-evaluation-and-hybrid-search.md`

## Global Constraints

- 既定の方式は hybrid。理由は、固有名詞(人名、店名、地名)を拾えないリスクを避けるため(本人の判断、2026-12-12)
- 重みの設定は、**測る前に、選ぶ基準を決める**(Task 4 に書く)。評価データに合わせた調整にしないため。質問を足してから、設定を動かす
- v1 の評価データ(`capture-search-corpus-v1.jsonl`、`capture-search-queries-v1.jsonl`)は、書き換えない。過去のレポートと、比べられるようにするため。v2 は、v1 に追記した別のファイル
- `rank_captures_by_hybrid` の既定の引数(`rrf_k=60`、`keyword_weight=1.0`)で、今の結果と、同じ順位になる(既存のテストが、そのまま通る)
- API の入出力の形は変わらない。`mode` の既定の値だけが変わる。`just openapi` の差分は、その既定の値だけ
- 評価のレポートは、**変更を commit した、きれいな作業ツリー**で測る。測ったら、そのレポートを commit してから、次を測る。同じ評価を、同時に 2 つ走らせない。試し(smoke)の実行は、`--reports-dir` をリポジトリの外にする
- 通常の pytest と CI は、外部の API を呼ばない。実 provider での測定は、手で行う
- docstring は日本語の Google style(全角括弧を使わない、RUF002/003)。TypeScript の JSDoc は、日本語で、`@param 名前 - 説明`
- 実装の分担: Claude は、RED のテストと、評価データと、文書を書く。`src/` は、ユーザーが書く。Step 3 は、関数名と概要の箇条書き
- ブランチ: `feat/search-weights`(`main` から)。名前の切り替えのあとに行うので、パッケージ名は `misura`(切り替え前に着手する場合は、`hibi`)
- 検証は、`uv run --project apps/api pytest apps/api/tests`、`ruff check --no-cache` と `ruff format --check --no-cache`(`apps/api/src apps/api/tests scripts`)、`uv run --project apps/api ty check apps/api/src`、`pnpm format:check`、`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build`
- commit メッセージに `Co-Authored-By:` を付けない

## Review Focus

1. 引数の既定のまま(`rrf_k=60`、`keyword_weight=1.0`)で、順位が、今の実装と一致する → Task 2
2. `keyword_weight` を下げると、keyword だけに出た文書が、semantic の上位の文書を押し下げなくなる。0 にすると、semantic だけと同じ順位になる → Task 2
3. 固有名詞の質問で、semantic が取りこぼす文書を、hybrid が拾える(あるいは、拾えないことが、数字で分かる) → Task 4
4. `mode` を指定しない API の呼び出しが、hybrid で動き、embedding が無い記録も、キーワードで残る → Task 5
5. 画面が、`mode` を送らなくなり、URL の `?mode=` が、あっても無視される(古いリンクが、壊れない) → Task 6
6. 選んだ設定の理由と、数字が、評価の文書に残る。選ぶ基準を、測る前に書いてある → Task 4、Task 7

---

## File Structure

| ファイル | 責務 |
| --- | --- |
| `docs/ai/evals/capture-search-corpus-v2.jsonl`、`capture-search-queries-v2.jsonl` (新規) | v1 に、固有名詞の文書と質問を足した評価データ |
| `apps/api/src/hibi/modules/captures/search.py` (変更) | `rank_captures_by_hybrid` に `rrf_k` と `keyword_weight` を足す |
| `apps/api/src/hibi/modules/captures/constants.py` (変更) | `CAPTURE_SEARCH_MODE_DEFAULT`、`HYBRID_RRF_K`、`HYBRID_KEYWORD_WEIGHT` |
| `apps/api/src/hibi/modules/captures/service.py`、`router.py` (変更) | 既定の mode と、重みを使う |
| `apps/api/src/hibi/evals/search.py`、`__main__.py`、`report.py` (変更) | `--rrf-k`、`--keyword-weight`、レポートの metadata |
| `apps/web/src/features/capture/capture-search-form.tsx`、`capture-search-params.ts`、`capture-search-results-section.tsx`、`apps/web/src/lib/api/capture-search.ts`、`apps/web/src/app/captures/page.tsx` (変更) | 方式の選択と `mode` の扱いを外す |
| `docs/ai/reports/<日付>-search-hybrid-*.{json,md}` (新規) | 測定のレポート |
| `docs/architecture/30-...`、`32-...` (変更) | 判断の記録 |

---

### Task 1: 固有名詞の質問を足した評価データ(v2)

**Files:**

- Create: `docs/ai/evals/capture-search-corpus-v2.jsonl`、`docs/ai/evals/capture-search-queries-v2.jsonl`
- Test: `apps/api/tests/test_eval_datasets.py`(既存に足す。なければ新規)

**Interfaces:**

- Produces: v2 のコーパスは、v1 の 65 件(`doc-001` から `doc-065`)を、そのまま含み、`doc-066` 以降に、固有名詞を含む文書を **12 件以上**足す。v2 の質問は、v1 の 32 問(`q-001` から `q-032`)を、そのまま含み、`q-033` 以降に、固有名詞の質問を **16 問以上**足す。足した質問の `tags` に、`proper-noun` を必ず含める

足す内容の方針(ユーザーが確認する。件数は下限):

- 人名: `田中さんに資料を送る`、`鈴木さんの誕生日プレゼントを選ぶ` のような記録と、質問 `田中`、`鈴木さん`。姓だけで探す質問を含める
- 店名、施設名: `山田歯科で定期検診`、`スターバックス渋谷店でコーヒー` と、質問 `山田歯科`、`スタバ`(言い換え)
- 地名: `京都出張の新幹線を取る` と、質問 `京都`
- **モデルが知らない、作った固有名詞**: `ハルカ書房で本を受け取る`、`ミズノ堂のポイント期限` と、質問 `ハルカ書房`。意味の近さでは取れず、語の一致だけが頼りになる質問。タグは `proper-noun` と `unseen`
- 同じ名前で、別の文書にも出る場合(関連する文書が複数)を、2 問以上
- 既存の `exact`、`synonym`、`paraphrase`、`notation` の質問は、v1 のまま。足した質問も、性質の tag(`exact` など)を、`proper-noun` に加えて付ける

- [ ] **Step 1: Write the failing test**

```python
from pathlib import Path

from hibi.evals.datasets import load_search_corpus, load_search_queries

EVALS = Path(__file__).resolve().parents[3] / "docs" / "ai" / "evals"


def test_v2_keeps_v1_and_adds_proper_noun_queries() -> None:
    v1_docs = load_search_corpus(EVALS / "capture-search-corpus-v1.jsonl")
    v2_docs = load_search_corpus(EVALS / "capture-search-corpus-v2.jsonl")
    assert v2_docs[: len(v1_docs)] == v1_docs
    assert len(v2_docs) >= len(v1_docs) + 12

    v1_queries = load_search_queries(EVALS / "capture-search-queries-v1.jsonl", v2_docs)
    v2_queries = load_search_queries(EVALS / "capture-search-queries-v2.jsonl", v2_docs)
    assert v2_queries[: len(v1_queries)] == v1_queries
    proper = [q for q in v2_queries if "proper-noun" in q.tags]
    assert len(proper) >= 16
    assert any("unseen" in q.tags for q in proper)
```

(ローダーの名前と引数は、`apps/api/src/hibi/evals/datasets.py` の実際の定義に合わせる。)

- [ ] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_datasets.py`
Expected: FAIL(v2 のファイルが無い)

- [ ] **Step 3: Write the data**

v1 の 2 つのファイルを、v2 にコピーして、末尾に追記する。`docId`、`queryId` は、v1 の続き番号。`relevantDocIds` は、必ず、v2 のコーパスにある ID だけを指す(ローダーが、存在しない ID を、行番号つきで拒む)。

- [ ] **Step 4: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_datasets.py`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add docs/ai/evals apps/api/tests
git commit -m "test(evals): add proper noun documents and queries as the v2 search dataset"
```

### Task 2: hybrid の RRF に `rrf_k` と `keyword_weight` を足す

**Files:**

- Modify: `apps/api/src/hibi/modules/captures/search.py`
- Test: `apps/api/tests/test_capture_search.py`

**Interfaces:**

- Consumes: `rank_capture_by_keyword`、`rank_captures_by_semantic`(変更しない)
- Produces: `rank_captures_by_hybrid(documents, *, user_id, query, embedder, rrf_k: int = 60, keyword_weight: float = 1.0) -> list[UUID]`。点は、keyword の検索で `keyword_weight / (rrf_k + 順位)`、semantic の検索で `1 / (rrf_k + 順位)` を足したもの。`keyword_weight` は 0 以上。0 のとき、keyword の分は足さない(ただし、semantic に出ない行は、点が 0 の行として、結果に出ない。「点が同じなら capture_id の昇順」の決まりは、そのまま)

- [ ] **Step 1: Write the failing tests**

```python
async def test_hybrid_defaults_keep_the_current_order() -> None:
    # 既存の hybrid のテストと同じ入力で、引数を省いた呼び出しと、
    # rrf_k=60, keyword_weight=1.0 を明示した呼び出しが、同じ順位を返す
    ...

async def test_a_lower_keyword_weight_lets_semantic_win() -> None:
    # keyword だけに出る文書 A(keyword 1 位)と、semantic だけに出る文書 B(semantic 1 位)。
    # 重み 1.0 では A が上(同点なら capture_id の昇順で決まる設計に注意し、
    # 点が違うよう、A は keyword と semantic の両方に 2 位で出るようにする)。
    # 重み 0.25 では B が A の上に来る。
    ...

async def test_keyword_weight_zero_matches_semantic_only() -> None:
    # keyword_weight=0 の結果が、semantic だけの順位と、同じ並びになる
    ...

async def test_keyword_weight_rejects_a_negative_value() -> None:
    with pytest.raises(ValueError):
        await rank_captures_by_hybrid(
            [], user_id=USER_ID, query="x", embedder=FAKE_EMBEDDER, keyword_weight=-0.1
        )
```

(入力の作り方は、`test_capture_search.py` の既存の部品を使う。1 つ目は、既存の hybrid のテストを、引数を明示した呼び出しでも、繰り返す形にする。)

- [ ] **Step 2: Run to verify they fail**

Run: `uv run --project apps/api pytest apps/api/tests/test_capture_search.py -k hybrid`
Expected: FAIL(`unexpected keyword argument`)

- [ ] **Step 3: Implement**

`rank_captures_by_hybrid` を直す。

- 引数 `rrf_k: int = _RRF_K`、`keyword_weight: float = 1.0` を足す。`keyword_weight` が負なら `ValueError`
- 点の足し方を、検索ごとの重みつきにする(keyword は `keyword_weight`、semantic は `1.0`)
- docstring に、重みの意味と、「なぜ重みを足したか(固有名詞を拾う keyword を保ちながら、言い換えで semantic を押し下げすぎないため)」を、日本語で書く

- [ ] **Step 4: Run to verify they pass**

Run: `uv run --project apps/api pytest apps/api/tests/test_capture_search.py apps/api/tests/test_capture_search_service.py`
Expected: PASS(既存のテストも、すべて通る)

- [ ] **Step 5: Commit**

```bash
git add apps/api
git commit -m "feat(search): let the hybrid rank take an RRF constant and a keyword weight"
```

### Task 3: 評価の runner に `--rrf-k` と `--keyword-weight` を足す

**Files:**

- Modify: `apps/api/src/hibi/evals/__main__.py`、`apps/api/src/hibi/evals/search.py`、`apps/api/src/hibi/evals/report.py`
- Test: `apps/api/tests/test_eval_search.py`

**Interfaces:**

- Produces: `python -m <package>.evals search ... --rrf-k 10 --keyword-weight 0.5`。省くと `60` と `1.0`。値は、レポートの metadata に `rrfK` と `keywordWeight` として残る。`--label` を省いたときの自動の label に、既定と違う値のときだけ、`k10-w0.5` のように含める

- [ ] **Step 1: Write the failing tests**

- 引数の解析: `--rrf-k 10 --keyword-weight 0.5` が、そのまま runner に渡る。`--rrf-k 0`、`--keyword-weight -1` は、終了コード 2 で、使い方を stderr に出して止まる(`--dimensions` の範囲の誤りと、同じ扱い)
- fake の embedder で、`--keyword-weight 0` の hybrid の指標が、semantic の指標と同じになる
- レポートの metadata に `rrfK` と `keywordWeight` が入る。既定のときも入る(値は 60 と 1.0)
- 自動の label は、既定のとき、今までと同じ(既存の label のテストが、そのまま通る)

- [ ] **Step 2: Run to verify they fail**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_search.py`
Expected: FAIL

- [ ] **Step 3: Implement**

- `__main__.py`: 2 つのオプションを足す。範囲の確認は、`--dimensions` と同じ場所(`_invalid_search_argument`)に置く
- `search.py`: hybrid を測る関数に、2 つの値を渡し、`rank_captures_by_hybrid` に、そのまま渡す(keyword と semantic の測定には、影響しない)
- `report.py`: metadata に 2 つの値を足す。レポートの JSON の形は、足すだけで、既存のキーは変えない

- [ ] **Step 4: Run to verify they pass**

Run: `uv run --project apps/api pytest apps/api/tests/test_eval_search.py` と、`ruff`、`ty`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api
git commit -m "feat(evals): pass the RRF constant and the keyword weight to the search evaluation"
```

### Task 4: 測って、設定を選ぶ(手作業)

**Files:**

- Create: `docs/ai/reports/<日付>-search-v2-*.{json,md}`(測るたびに、commit する)
- Modify: `docs/architecture/30-week10-5-evaluation-and-hybrid-search.md`(結果と判断を、追記する)

選ぶ基準を、**測る前に**、次のとおり決める。

1. 比べる設定の候補は、`k` を `10`、`30`、`60`、keyword の重みを `0.25`、`0.5`、`0.75`、`1.0` の、12 通り(丸い値だけ。細かく動かさない)
2. 比べる相手は、同じ v2 のデータの、semantic だけ、keyword だけ
3. 採用の条件(すべて満たす設定の中から、MRR が最も高いものを選ぶ):
   - 全体の Recall@5 が、semantic だけより、0.03 以上は下がらない
   - `proper-noun` の質問の Recall@5 が、semantic だけ以上
   - `exact` の質問は 1.000
   - `paraphrase` の質問の Recall@5 が、semantic だけより、0.10 以上は下がらない
4. 条件を満たす設定が無いときは、選ばずに、数字をユーザーに示して、決めてもらう(基準を、あとから動かさない)
5. 質問は 48 問ほどで、`proper-noun` は 16 問ほど。1 問の違いで、値が 0.06 前後動く。差が、その幅に収まる設定の間では、優劣をつけない(同じ程度のものとして、`k` と重みが、丸いほうを選ぶ)

- [ ] **Step 1:** 作業ツリーが、きれいで、`feat/search-weights` の、Task 1 から 3 が commit 済みであることを確認する
- [ ] **Step 2:** 試しに、fake の embedder で、v2 の評価が走ることを確認する(`--reports-dir` を、リポジトリの外にする)
- [ ] **Step 3:** 実 provider(256 次元)で、v2 の semantic、keyword、hybrid(既定の `k=60`、重み 1.0)を測る。レポートを commit する
- [ ] **Step 4:** hybrid の 12 通りを、1 つずつ測る。測るたびに、レポートを commit してから、次を測る。同じ評価を、同時に走らせない
- [ ] **Step 5:** 基準に照らして、設定を選ぶ(または、選べないと、ユーザーに示す)。`30-...` に、結果の表、選んだ設定、選んだ理由、選ばなかった理由を追記する
- [ ] **Step 6: Commit**

```bash
git add docs/ai/reports docs/architecture/30-week10-5-evaluation-and-hybrid-search.md
git commit -m "docs(evals): record the hybrid weights chosen on the proper noun dataset"
```

### Task 5: API の既定を hybrid にして、選んだ重みを使う

**Files:**

- Modify: `apps/api/src/hibi/modules/captures/constants.py`、`service.py`、`router.py`
- Regenerate: `contracts/openapi.json`、`packages/api-client/src/generated`
- Test: `apps/api/tests/test_capture_search_service.py`、`apps/api/tests/test_capture_search_router.py`(既存のルーターのテストの置き場所に合わせる)

**Interfaces:**

- Produces: `CAPTURE_SEARCH_MODE_DEFAULT = "hybrid"`、`HYBRID_RRF_K`、`HYBRID_KEYWORD_WEIGHT`(`constants.py`。値は Task 4 で選んだもの)。`GET /captures/search` の `mode` の既定が `hybrid`

- [ ] **Step 1: Write the failing tests**

- ルーター: `mode` を指定しない呼び出しが、hybrid の経路を通る(サービスの呼び出しの引数の `mode` が `"hybrid"`)
- サービス: hybrid のとき、`rank_captures_by_hybrid` に、`HYBRID_RRF_K` と `HYBRID_KEYWORD_WEIGHT` が渡る
- embedding が無い記録が、キーワードに語が重なれば、hybrid の結果に残る(既存のテストの確認)
- `mode=keyword`、`mode=semantic` の指定は、今までどおり、その方式で動く

- [ ] **Step 2: Run to verify they fail**

Run: `uv run --project apps/api pytest apps/api/tests -k "search"`
Expected: FAIL

- [ ] **Step 3: Implement**

- `constants.py` に、3 つの定数を足す。`HYBRID_*` の値に、Task 4 の文書への参照を、コメントで残す
- `router.py` の `mode` の既定を、`CAPTURE_SEARCH_MODE_DEFAULT` にする
- `service.py` の hybrid の呼び出しに、重みを渡す
- `just openapi` を実行して、`contracts/openapi.json` とクライアントを作り直す(差分は、`mode` の既定の値)

- [ ] **Step 4: Run to verify they pass**

Run: `uv run --project apps/api pytest apps/api/tests`、`just openapi` のあとの `git diff --exit-code -- contracts packages/api-client/src/generated` は、`mode` の既定の値だけを示す
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api contracts packages
git commit -m "feat(search): make hybrid the default search mode with the chosen weights"
```

### Task 6: 画面から、方式の選択と `mode` を外す

**Files:**

- Modify: `apps/web/src/features/capture/capture-search-form.tsx`、`capture-search-params.ts`、`capture-search-results-section.tsx`、`apps/web/src/lib/api/capture-search.ts`、`apps/web/src/app/captures/page.tsx`
- Test: `apps/web/tests/capture-search-form.test.tsx`、`capture-search-params.test.ts`、`capture-search-results-section.test.tsx`、`captures-page.test.tsx`

**Interfaces:**

- Produces: `parseCaptureSearchParams(params) -> { q: string } | null`(`mode` を返さない)。`CaptureSearch = { q: string }`。`searchCapturesFromApi({ q })` は、`mode` を、API に送らない(API の既定の hybrid を使う)
- Consumes: 生成されたクライアントの、`mode` が省略できる検索の呼び出し

- [ ] **Step 1: Write the failing tests**

- `capture-search-form.test.tsx`: ラジオボタン(`type="radio"`)が出ない。`name="mode"` の入力が出ない。`q` の入力と、検索のボタンは出る
- `capture-search-params.test.ts`: `{ q: "ミルク", mode: "semantic" }` を渡しても、返り値は `{ q: "ミルク" }`(`mode` を無視する。古いリンクが、壊れない)
- `capture-search-results-section.test.tsx`: API の呼び出しに、`mode` が含まれない
- `captures-page.test.tsx`: `?q=...&mode=semantic` で来ても、検索の結果が出る

- [ ] **Step 2: Run to verify they fail**

Run: `pnpm --filter @hibi/web test`(名前の切り替えのあとは `@misura/web`)
Expected: FAIL

- [ ] **Step 3: Implement**

- 検索の欄から、方式の選択を外す(`fieldset` ごと)
- `parseCaptureSearchParams` から `mode` の扱いを外し、型を直す
- 結果の節と、`searchCapturesFromApi` から、`mode` を外す
- `captures/page.tsx` の `defaultMode` と、`key` の `mode` の部分を外す
- この画面の見た目の置き換えは、UI の反映の PR で行う。ここでは、機能の変更だけ

- [ ] **Step 4: Run to verify they pass**

Run: `pnpm format:check`、`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(web): search with the default mode and drop the mode choice"
```

### Task 7: 判断を文書に残す

**Files:**

- Modify: `docs/architecture/32-week10-5-screen-structure.md`(「検索の既定の方式」に、選んだ設定と、評価の結果への参照)、`docs/architecture/26-week8-search.md`(`mode` の既定が変わったこと)、`docs/architecture/11-implementation-schedule.md`(Week 10.6 の検索の項目に、完了の印)

- [ ] **Step 1:** 文書を直す。選んだ `k` と重み、v2 の数字(全体、`proper-noun`、`paraphrase`)、レポートへのリンクを書く
- [ ] **Step 2: Commit**

```bash
git add docs
git commit -m "docs: record the default hybrid search and the chosen weights"
```

PR を開く(milestone「Week 10.6」)。CI が緑で、squash merge する。

---

## Self-Review

- spec の「検索の既定」(既定は hybrid、API の `mode` の既定を変える、画面の選択を外す、重みは、固有名詞を足した評価で決める)は、Task 1(評価データ)、Task 2 と 3(重みと runner)、Task 4(測定と選択)、Task 5(API)、Task 6(画面)に入っている
- 選ぶ基準を、測る Task の中に、測る前の規則として書いてある。選べないときは、ユーザーに戻す
- 画面の見た目の置き換え(検索欄を含む)は、UI の反映の plan(`2026-12-12-week10-6-ui.md`)に任せ、この plan は、機能の変更に限った
