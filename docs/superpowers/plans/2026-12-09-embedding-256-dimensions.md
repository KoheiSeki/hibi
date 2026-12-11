# embedding を 256 次元に上げる Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 本番の embedding を 8 次元から 256 次元に上げる。DB の列、定数、版、fake の embedder、評価の既定を、同じ値にそろえる。

**Architecture:** 次元数と版の定数は `hibi/ai/embedding.py` の 1 か所にあり、provider と fake と評価の既定が、そこを読む。DB は migration で列の型と check 制約を変える。embedding は本文から作り直せる派生データで、8 次元のベクトルは 256 次元に変換できないので、migration が行を消す。新しい embedding は、完了した Capture の処理(job)が作る。

**Tech Stack:** Python 3.14、SQLAlchemy、pgvector(`extensions.vector`)、Supabase の migration、pytest。

**Spec:** `docs/architecture/30-week10-5-evaluation-and-hybrid-search.md` の `### embedding の次元`(判断と、次元を上げる作業の一覧)

## Global Constraints

- 次元は 256、版は `capture-embed-v2`。この 2 つを、定数と DB の check 制約の両方に、同じ値で書く
- 既存の migration は書き換えない。`supabase/migrations/` に新しいファイルを足す(`20261107075656_capture_embeddings.sql` は、そのまま)
- check 制約の名前は、既存のまま使う: `ck_capture_embeddings__embedding_dimensions`、`ck_capture_embeddings__embedding_version`
- hybrid は既定にしない。API の `mode` の既定は `keyword` のまま。画面は変えない
- API の入出力は変わらない。`just openapi` で差分が出ない
- Capture 本体の検索(keyword)と、embedding が無い Capture の扱いは、変えない(embedding が無い行は、semantic の対象外で、keyword では見つかる)
- 通常の pytest と CI は外部の API を呼ばない。実 provider の確認は手で行う
- docstring は日本語の Google style(全角括弧を使わない、RUF002/003)
- 実装の分担: Claude は RED のテストと文書を書く。`src/` と migration の SQL はユーザーが書く。Step 3 は関数名と概要の箇条書き
- 検証は `uv run --project apps/api pytest apps/api/tests`、`ruff check` と `ruff format --check`(`apps/api/src apps/api/tests scripts`)、`uv run --project apps/api ty check apps/api/src`
- commit メッセージに `Co-Authored-By:` を付けない

## Review Focus

1. 8 次元の embedding の行が残っている DB に、新しい migration を当てても失敗せず、`app.capture_embeddings` が空になる → Task 2 の手動確認
2. 8 次元のベクトルを、256 次元の列に入れようとすると、DB が拒む(ずれたまま保存されない) → Task 2
3. 本物の provider が、256 次元を返す(`CAPTURE_EMBED_DIMENSIONS` のまま呼んで、長さが合う) → Task 2 の手動確認(live の integration テスト)
4. fake の固定ベクトル(`牛乳を買う` と `ミルク` など)の cosine が 1 のままで、semantic の順位が変わらない → Task 1
5. 評価の既定の次元(`--dimensions` を省いたとき)が本番と同じ 256 で、label、metadata、embedder がそろう。本番の経路で測った数字が、`--dimensions 256` で測った baseline と一致する → Task 1、Task 3

デプロイの順序(Week 11 で扱う): migration を先に当て、そのあとで新しいコードを出す。逆だと、古い worker が 8 次元のベクトルを、256 次元の列に書こうとして失敗する。job の retry で回復するが、先に migration を当てる。

---

## File Structure

| ファイル | 責務 |
| --- | --- |
| `apps/api/src/hibi/ai/embedding.py` (変更) | 次元数と版の定数 |
| `apps/api/src/hibi/ai/fake_embedder.py` (変更) | 固定ベクトルを、本番の次元の one-hot にする |
| `apps/api/src/hibi/ai/provider_embedder.py` (変更) | docstring の更新だけ |
| `apps/api/src/hibi/evals/__main__.py` (変更) | `--dimensions` の help の更新だけ |
| `apps/api/src/hibi/modules/captures/models.py` (変更) | `Vector(8)` を、定数から決める |
| `supabase/migrations/20261209120000_capture_embeddings_256.sql` (新規) | 列の型と check 制約を変える |
| `apps/api/tests/embedding_helpers.py` (新規) | テストが使う `one_hot(index)` |
| `docs/architecture/15-table-catalog.md`、`26-week8-search.md` (変更) | 列の型、次元、版の記述 |

---

### Task 1: 定数と fake の embedder、既存テストの追従

**Files:**

- Modify: `apps/api/src/hibi/ai/embedding.py`、`apps/api/src/hibi/ai/fake_embedder.py`、`apps/api/src/hibi/ai/provider_embedder.py`、`apps/api/src/hibi/evals/__main__.py`
- Create: `apps/api/tests/embedding_helpers.py`
- Test: `apps/api/tests/test_capture_search.py`、`test_process_capture_service.py`、`test_eval_search.py`

**Interfaces:**

- Produces: `CAPTURE_EMBED_DIMENSIONS = 256`、`CAPTURE_EMBED_VERSION = "capture-embed-v2"`(`hibi.ai.embedding`)。Task 2 の migration と model が、同じ値を使う
- Produces: `one_hot(index: int) -> tuple[float, ...]`(`tests/embedding_helpers.py`)。長さは `CAPTURE_EMBED_DIMENSIONS`、`index` の位置だけ 1.0、残りは 0.0

- [ ] **Step 1: Write the failing tests**

`tests/embedding_helpers.py`: `one_hot` を置く(テストの共通部品)。

`tests/test_capture_search.py`:

```python
def test_production_embedding_is_256_dimensions_and_v2() -> None: ...
    # CAPTURE_EMBED_DIMENSIONS == 256、CAPTURE_EMBED_VERSION == "capture-embed-v2"。spec の値を固定する
```

既存のテストを、8 次元の tuple の直書きから、`one_hot` に置き換える。

- `test_capture_search.py`: 固定ベクトルのテスト(`牛乳を買う`、`ミルク` は `one_hot(0)`、`あとで読む記事`、`読みもの` は `one_hot(1)`)、未知の本文のテスト(`first.vector != one_hot(0)`)、版の違いを飛ばすテストの `vector=`
- `test_process_capture_service.py`: 保存される embedding の `vector` が `one_hot(0)`
- `test_eval_search.py`: fake の label が `f"fake-{CAPTURE_EMBED_DIMENSIONS}d"`、`metadata["dimensions"] == CAPTURE_EMBED_DIMENSIONS`、provider の既定が `{"dimensions": CAPTURE_EMBED_DIMENSIONS}`。256 を直書きせず、定数で書く。本番の定数が変わっても、テストが追従する
- `test_provider_embedder.py`: `test_provider_embedder_rejects_a_vector_of_another_length_than_requested`。「256 を求めて、本番の 8 が返る」という、本番の次元が 8 であることに依存した前提を、「`CAPTURE_EMBED_DIMENSIONS // 2` を求めて、本番の次元のベクトルが返る」に直す。本番が 256 になると、元の前提では、求めた次元と返った次元が一致して、例外が出ない

この Task のテストは、次元の値(256 と v2)を固定する 1 件(`test_production_embedding_is_256_dimensions_and_v2`)以外、定数から期待値を作る。そのため、RED で落ちるのは、その 1 件だけになる(他は、定数が 8 のうちも、256 になったあとも通る)。

- [ ] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest apps/api/tests/test_capture_search.py apps/api/tests/test_process_capture_service.py apps/api/tests/test_eval_search.py -v`
Expected: FAIL は 1 件だけ(`test_production_embedding_is_256_dimensions_and_v2` が `8 != 256`)。他のテストは、定数から期待値を作るので、まだ通る

- [ ] **Step 3: Implement**

- `embedding.py`: `CAPTURE_EMBED_DIMENSIONS` を 256、`CAPTURE_EMBED_VERSION` を `"capture-embed-v2"` にする
- `fake_embedder.py`: 固定ベクトルの tuple の直書きを、本番の次元の one-hot を作る private 関数 `_one_hot(index: int) -> tuple[float, ...]` に置き換える。`_hash_vector` と `_token_index` は、定数を読んでいるので、変えない
- `provider_embedder.py`: クラスの docstring の「評価だけが、DB を変えずに、8 次元と 256 次元の semantic 検索の差を測るために変える」を、現状に合わせる(本番の既定は 256。評価は、他の次元との差を測るために変える)
- `evals/__main__.py`: `--dimensions` の help の `default: 8, the production value` を、`CAPTURE_EMBED_DIMENSIONS` から作る文にする。`_dimensions`、`_search_label`、`_invalid_search_argument` は、定数を読んでいるので、変えない

- [ ] **Step 4: Run to verify it passes**

Run: `uv run --project apps/api pytest apps/api/tests`、`ruff check`、`ruff format --check`、`ty check apps/api/src`
Expected: PASS(DB を使う integration のテストは、通常の実行では除外される。Task 2 で確かめる)

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/hibi/ai apps/api/src/hibi/evals/__main__.py apps/api/tests
git commit -m "feat(search): raise the embedding to 256 dimensions and version v2"
```

Task 2 を適用するまで、ローカルの DB は 8 次元の列のままで、`just dev-worker` が embedding を書けない。Task 2 の commit まで、続けて作業する。

---

### Task 2: migration と model、DB での確認

**Files:**

- Create: `supabase/migrations/20261209120000_capture_embeddings_256.sql`
- Modify: `apps/api/src/hibi/modules/captures/models.py`、`docs/architecture/15-table-catalog.md`、`docs/architecture/26-week8-search.md`
- Test: `apps/api/tests/integration/test_capture_repository.py`

**Interfaces:**

- Consumes: Task 1 の `CAPTURE_EMBED_DIMENSIONS`、`CAPTURE_EMBED_VERSION`
- Produces: `app.capture_embeddings.embedding` が `extensions.vector(256)`。`embedding_dimensions = 256`、`embedding_version = 'capture-embed-v2'` の check 制約。`CaptureEmbeddingModel.embedding` は `Vector(CAPTURE_EMBED_DIMENSIONS)`

- [ ] **Step 1: Write the failing tests**

`tests/integration/test_capture_repository.py`:

```python
def _embedding(vector: tuple[float, ...] | None = None) -> Embedding: ...
    # 既定は one_hot(0)。8 次元の tuple の直書きをやめる
async def test_embedding_with_the_wrong_dimensions_is_rejected(...) -> None: ...
    # 8 次元のベクトルを持つ Embedding(dimensions=8)を完了更新に渡すと、DB の例外になり、行は残らない
```

既存の embedding のテスト(保存、同じ本文なら作り直さない、本文が違えば置き換える)は、`_embedding()` の既定が 256 次元になるので、そのまま通る。

- [ ] **Step 2: Run to verify it fails**

Run: `uv run --project apps/api pytest -m integration apps/api/tests/integration/test_capture_repository.py -v`(Supabase local が必要。`HIBI_SUPABASE_URL` などは `apps/api/.env.local`)
Expected: FAIL(列がまだ 8 次元で、256 次元のベクトルを入れられない)

- [ ] **Step 3: Implement**

- `models.py`: `mapped_column(Vector(8))` を `Vector(CAPTURE_EMBED_DIMENSIONS)` にする
- migration(新規ファイル)に、次を、この順に書く
  1. `app.capture_embeddings` の行をすべて消す。コメントに理由を書く(本文から作り直せる派生データで、8 次元のベクトルは変換できない)
  2. 2 つの check 制約(`ck_capture_embeddings__embedding_dimensions`、`ck_capture_embeddings__embedding_version`)を落とす
  3. `embedding` 列の型を `extensions.vector(256)` にする
  4. 同じ名前で、`embedding_dimensions = 256`、`embedding_version = 'capture-embed-v2'` の check 制約を足す
- `15-table-catalog.md`: `embedding` の型を `vector(256)`、`embedding_dimensions` の説明を「現状は 256」、`embedding_version` を `capture-embed-v2` にする
- `26-week8-search.md`: `embedding_version` の値、fake の固定ベクトルの次元(8 から 256)、「8 次元では `牛乳を買う` と同じ次元に落ちることがある」の段落(256 次元では、hash の衝突が起きにくいことに合わせる)

- [ ] **Step 4: Run to verify it passes**

Run: `supabase db reset`(ローカルに全 migration を当て直す)のあと、`uv run --project apps/api pytest -m integration apps/api/tests/integration/test_capture_repository.py -v`
Expected: PASS

- [ ] **Step 5: 8 次元の行が残る DB に当てる(手動、Review Focus 1)**

Run: `supabase db reset --version 20261115064936` で、新しい migration の 1 つ前まで戻す。`app.capture_embeddings` に、8 次元の行を 1 つ入れる(SQL は、`insert` で `vector(8)`、`embedding_dimensions = 8`、`embedding_version = 'capture-embed-v1'`。Capture と profile の行が要る)。そのあと `supabase migration up` で当てる。
Expected: 失敗せず、`select count(*) from app.capture_embeddings` が 0

- [ ] **Step 6: 本物の provider で、256 次元が返る(手動、Review Focus 3)**

Run: `uv run --project apps/api pytest -m integration apps/api/tests/integration/test_provider_embedder_live.py -v`(`apps/api/.env.local` に embedding のキーとモデルが要る。1 回の呼び出し)
Expected: PASS(`dimensions` と `len(vector)` が 256)

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations/20261209120000_capture_embeddings_256.sql apps/api/src/hibi/modules/captures/models.py apps/api/tests/integration docs/architecture/15-table-catalog.md docs/architecture/26-week8-search.md
git commit -m "feat(db): store embeddings as 256-dimension vectors"
```

---

### Task 3: 本番の経路での測り直しと記録

**Files:**

- Modify: `docs/architecture/30-week10-5-evaluation-and-hybrid-search.md`(`### embedding の次元` の「次元を上げる作業」に、この計画へのリンクと、完了を書く)、`docs/architecture/11-implementation-schedule.md`(Week 10.5 の項目に、embedding の次元を上げたことを足す)
- Create: `docs/ai/reports/YYYY-MM-DD-search-provider-256d*.{md,json}`(測り直しのレポート)

**Interfaces:**

- Consumes: Task 1 の評価の既定の次元(`--dimensions` を省くと 256)

- [ ] **Step 1: 本番の既定で測り直す**

Run: コードを commit してクリーンな木にしてから、`just eval-search --embedder provider --label provider-prod-default`(`--dimensions` を付けない)
Expected: Dimensions が 256。keyword の Recall@5 が 0.359、semantic が 0.814 と MRR 0.772、hybrid が 0.741 と MRR 0.723。評価の既定が本番と同じ 256 で、以前の `--dimensions 256` の baseline と一致する(Review Focus 5)

- [ ] **Step 2: 全ゲート**

Run: `uv run --project apps/api pytest apps/api/tests`、`ruff format --check`、`ruff check`、`ty check apps/api/src`、`corepack pnpm typecheck && corepack pnpm lint && corepack pnpm test && corepack pnpm build`、`just openapi` で差分が出ない。build のあと `git checkout apps/web/next-env.d.ts`
Expected: すべて GREEN

- [ ] **Step 3: 文書を更新して commit**

spec の「次元を上げる作業」の節の末尾に、この計画へのリンクと、完了したことを書く。スケジュールの Week 10.5 の項目に、「本番の embedding を 256 次元にする」を足す。

```bash
git add docs/ai/reports docs/architecture/30-week10-5-evaluation-and-hybrid-search.md docs/architecture/11-implementation-schedule.md
git commit -m "docs: record that the production embedding now uses 256 dimensions"
```

---

## 判断メモ

- **embedding の行を消す理由:** 8 次元のベクトルは、256 次元には変換できない。本文から作り直せる派生データなので、消して、job が作り直す。Capture 本体は消えない。embedding が無い行は、semantic の対象外で、keyword では見つかる
- **既存の Capture の embedding を、一括で作り直す仕組みは作らない:** 本番にまだ公開していないので、消えるのはローカルの開発データだけ。公開後に、版を上げる必要が出たときに、作り直しの仕組み(job)を計画する
- **repository で版を確かめない理由:** DB の check 制約が、現行の版以外の行を許さない。版を上げる migration が、旧版の行を消すので、旧版の embedding が、コードに届く経路が無い。`has_same_content_embedding` は、本文の hash だけを見る今のままにする
- **fake の次元も 256 にする理由:** fake の embedding も、同じ列に保存される。本番の次元と違うと、DB のテストと、評価の fake の run が、列の次元と合わない
- **評価の既定を、本番の定数にそろえる理由:** `--dimensions` を省いたときに、本番と同じ条件で測れる。8 次元で測りたいときは、`--dimensions 8` を付ける
- **要確認(spec で決めた前提):** 256 次元に決めた根拠は、質問 32 問の評価。MRR の 128 次元との差は、この評価データでは確かめられていない。メモが 10 万件を超えて、容量や計算時間が問題になるときは、128 次元か、pgvector の索引を検討する
