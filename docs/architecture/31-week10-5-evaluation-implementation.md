# Week 10.5: 評価の仕組みと hybrid 検索の実装方針

[Week 10.5 の方針](./30-week10-5-evaluation-and-hybrid-search.md) を、どう実装するかに落とす。順番とテストは [plan](../superpowers/plans/2026-11-23-week10-5-evaluation-and-hybrid-search.md) にある。この文書は、plan の Task ごとに「なぜこの形にするか」と「どこで迷いそうか」をまとめる。画面の整理と UI は、別の文書で扱う。

## このステップのゴール

評価を「1 回流して数字を見る道具」ではなく、**同じ条件で何度でも比べられる仕組み**にする。全 Task で、次の 3 つを守る。

1. **入力を固定する:** 評価データは版つきのファイルで、中身の hash をレポートに残す
2. **実行を記録する:** commit の SHA、モデル、question / prompt の版、temperature を、結果と一緒に残す
3. **本番と同じ経路を通す:** 分類は `normalize_classification` と `decide_capture_route` を、検索は本番の順位付けの関数を、そのまま呼ぶ。評価のための別実装を作らない

完了条件は [方針](./30-week10-5-evaluation-and-hybrid-search.md#このステップのゴール) のとおり。

## やらないこと

| 先送り | 理由 |
| --- | --- |
| 評価用の DB、Supabase への接続 | 検索も分類も、純粋な関数と adapter だけで評価できる。DB を挟むと、再現性が下がり、遅くなる |
| 評価結果を保存するテーブル、ダッシュボード | レポートを Git で残せば、比較と履歴は足りる。必要になったら Langfuse などを検討する |
| rate limit の自動調整 | `--concurrency` で足りる。429 は失敗として数え、件数で気づく |
| LLM による判定、人手の評価画面 | この週の指標は、すべて正解と比べて機械的に出せる |
| 本番の分類器、検索の既定、embedding の次元の切り替え | 評価の結果を見てから、別の作業で決める |

## 依存の流れ

```text
python -m hibi.evals (CLI)                                        Task 4, 5, 7
  ├─ datasets.py   評価データを読む・検証する・hash を取る           Task 1
  ├─ classification.py                                              Task 4
  │    └─ CaptureClassifier (fake / Jev / LlmCaptureClassifier)     Task 5
  │         → normalize_classification → decide_capture_route        本番と同じ
  ├─ search.py                                                      Task 7
  │    └─ keyword / semantic / hybrid の順位付け                     Task 6
  │         ← TextEmbedder (fake / ProviderTextEmbedder)             本番と同じ
  ├─ metrics.py    純粋関数                                          Task 3
  └─ report.py     metadata、git の状態、Markdown と JSON             Task 4
```

依存は `evals` から業務の層への一方向にする。`modules/` と `ai/` は `evals` を import しない。`evals` は API の起動(`create_app`)や worker からも読まれない。

---

## Task 1: 評価データの読み込みと検証

**作るもの:** `evals/__init__.py`、`evals/datasets.py`

**要点**

- **読み込みと検証を 1 か所にまとめる。** run の途中で不正なデータに気づくと、それまでにモデルを呼んだ費用が無駄になる。CLI は最初に全件を読み、検証を通ってからモデルを呼ぶ
- **エラーは「どのファイルの何行目の、どの項目か」まで出す。** 例: `capture-classification-v1.jsonl line 12: expectedCategory "learning" is not one of chat, expense, note, reminder, shopping`。評価データは手で書くので、直す場所がすぐ分かることが大事
- **hash はファイルのバイト列で取る。** JSON を読み直した値ではなく、ファイルそのもの。空白の違いも「別のデータ」として扱い、レポートの再現条件をはっきりさせる
- **JSON の項目名(camelCase)は、この file の中だけで扱う。** 外へは snake_case の dataclass で渡す。API の schema と同じ考え方
- `REPO_ROOT` と既定のパス、`DISPUTED_TAG` は `evals/constants.py` に置く。`evals/` の複数の file(datasets、report、classification、search、CLI)が使うため
- `REPO_ROOT` は `Path(__file__).resolve().parents[5]`。`fake_classifier.py` と同じ深さなので、同じ式になる。`ai/` から `evals/constants.py` は import しない。本番のコードが評価の道具に依存しないようにするため

**迷いそうなところ**

- 検証は「最初の不正で止める」。全件の不正をまとめて出す方が親切だが、v1 では実装を小さく保つ
- 空行は飛ばす。末尾の改行の有無で、エラーにしない

---

## Task 2: 分類の評価データ

**作るもの:** `docs/ai/evals/capture-classification-v1.jsonl`(Claude が案を作り、ユーザーが全件を確定する)

**要点**

- **本当に記録しそうな文にする。** 「牛乳を買う」のような典型だけでなく、「牛乳きれてた」「ぎゅうにゅう 2 本」のような、実際の打ち方を入れる
- **tags で難しさを分ける。** tags ごとの正解率が、モデルの弱点の地図になる

| tag | 例 | 見たいこと |
| --- | --- | --- |
| `basic` | 牛乳を買う | 典型を落とさないか |
| `relative-date` | 来週の火曜に歯医者 | 日付の表現を reminder と読めるか |
| `amount` | コンビニ 680、昼 ¥1,200 | 金額の書き方の揺れ |
| `colloquial` | 牛乳きれてた、あとでみる | 話し言葉、省略 |
| `notation` | ギュウニュウ、ｌｕｎｃｈ ９８０円 | かな・カナ・全角半角 |
| `mixed` | 明日 1500 円の本を買う | 2 つの category にまたがる。正解は「主な目的」で決める |
| `ambiguous` | あれやっといて | 聞き返すべき(`shouldClarify: true`) |

- **`shouldClarify: true` の正解の category は、人が一番ありそうだと思うもの。** 分類の指標と、聞き返しの指標を、同じケースで別々に測るため

**迷いそうなところ**

- **迷ったら `disputed` を付ける。** 正解の決まらないケースで、モデルを採点しない。ただし、`disputed` が全体の 1 割を超えたら、category の定義が曖昧な合図なので、記録しておく
- 既存の `capture-route-v1.jsonl` は触らない。fake の分類器が答えを引く表で、Week 5 からのテストが依存している

---

## Task 3: 指標の計算

**作るもの:** `evals/metrics.py`

**要点**

- **すべて純粋関数にする。** 入力は `Sequence[str]`、`Sequence[bool]`、`Sequence[float]`、`AbstractSet[str]` だけ。dataclass や分類器を知らない。テストを手計算で書けるようにするため
- **分母が 0 のときは 0.0 を返し、例外にしない。** 件数の少ない category や、正解の無い質問があっても、レポート全体が止まらないように
- **macro-F1 は、正解に 1 件以上ある category だけで平均する。** 評価データに無い category を 0 として混ぜると、データの偏りが指標に出てしまう
- **percentile は nearest-rank 法。** 線形補間より説明しやすく、件数が少ないときに、実在しない値を出さない
- **nDCG の関連は 2 値。** 段階を付けると、評価データを作る手間が大きく増える。v1 は 2 値で始め、必要なら v2 で段階を足す

**迷いそうなところ**

- **calibration の区間は Decimal で決める。** 浮動小数の掛け算(`0.7 * 10` は `7.000000000000001`)は、値によって境界の区間がずれることがある。`Decimal(str(c)) * 10` の整数部で決める。1.0 は最後の区間(0.9〜1.0)に入れる
- 標準偏差は標本標準偏差(`statistics.stdev`)。1 件なら 0.0

---

## Task 4: 分類の run、レポート、CLI

**作るもの:** `ai/usage.py`、`evals/report.py`、`evals/classification.py`、`evals/__main__.py`、`justfile` の `eval-classification`

### 呼び出しの記録(`ai/usage.py`)

`LlmUsage` は、分類器と run の両方が同じ 1 つを持つ、可変の入れ物。

- **トークン数は、1 回でも不明が混ざったら、以後は None にする。** 手元のサーバーは usage を返さないことがある。0 と足すと「費用 0」と誤読される。合計が出せないなら、出さない
- **不正な出力の数(`invalid_outputs`)を数える。** LLM の分類器(Task 5)は、不正な出力を例外にせず `unknown` にする。正解率だけでは「間違えた」のか「形を守れなかった」のかが分からないので、別に数える
- 既存の `record_llm_call()`(テストで LLM の呼び出し回数を見るための global)は残す。`LlmUsage` とは別物で、置き換えない

### レポート(`evals/report.py`)

- **ファイル名は `YYYY-MM-DD-<suite>-<label>`。** 同じ日に同じ label で再実行したら、`-2`、`-3` を付ける。前の結果を消さないため
- **base URL は host と port だけを残す。** `urlsplit(url).hostname` と `port` から組み立てる。`https://user:secret@...` のような URL でも、キーやパスがレポートに出ない
- **git の状態は、SHA と「未 commit の変更があったか」の 2 つ。** 変更があった run は、Markdown に `uncommitted changes` と明記する。比較に使ってよいかを、読む人が判断できるように
- **JSON は `{"metadata", "metrics", "cases"}` の 3 つに分ける。** cases にはケースごとの予測を全部入れる。あとで「どのケースを間違えたか」を、run をやり直さずに調べられる

Markdown は次の形にする(英語。数値は形を示す例で、実測値ではない)。

```markdown
# Classification evaluation: local-qwen2.5-7b

## Run
| Item | Value |
| --- | --- |
| Started at | 2026-12-05T21:10:00+09:00 |
| Commit | 1a2b3c4 (uncommitted changes) |
| Dataset | docs/ai/evals/capture-classification-v1.jsonl (sha256: 9f86…) |
| Implementation | llm |
| Model | mlx-community/Qwen2.5-7B-Instruct-4bit @ localhost:8080 |
| Prompt version | capture-llm-classify-v1 |
| Temperature | 0.0 |
| Repeats | 1 |

## Summary
| Metric | Value |
| --- | --- |
| Accuracy | 0.82 |
| Macro-F1 | 0.79 |
| Clarification F1 | 0.64 |
| Failures | 0 |
| Disputed (excluded) | 2 |

## Per category
## Confusion matrix
## Clarification
## Calibration
## By tag
## Latency and cost
```

### 分類の run(`evals/classification.py`)

- **1 ケースの流れは、本番の `CaptureService.process_capture` と同じ順にする。** `classify_capture(raw_text, question_version=CAPTURE_QUESTION_VERSION)` → `normalize_classification` → `decide_capture_route`。評価で良い結果が出ても、本番と経路が違えば意味がない
- **並列は `asyncio.Semaphore` で絞り、`asyncio.gather` で全ケースを流す。** `gather` は入力の順を保つので、結果はケースの順に並ぶ。既定は 4、`--base-url` があるときは 1(外部 API の rate limit と、手元のモデルのメモリを守るため)
- **捕まえる例外は `ClassificationTimeoutError` だけ。** それ以外(実装の誤り)は上へ流して run を止める。バグを「失敗 1 件」として数えると、指標が静かに壊れる
- **`disputed` のケースは、指標から外して件数だけ出す**

失敗(timeout)は、指標によって扱いを分ける。

| 指標 | 失敗の扱い | 理由 |
| --- | --- | --- |
| 正解率、category ごとの指標、混同行列 | 不正解として数える(予測は `error`) | 利用者から見ると、仕分けられなかったことに変わりはない |
| 聞き返しの precision / recall | 除く | 判断そのものが無い |
| calibration | 除く | confidence が無い |

**repeats が 2 以上のとき:** 正解率、macro-F1、聞き返しの F1 だけを repeat ごとに計算し、平均と標準偏差を出す。混同行列などの詳細は、全 repeat の予測を合わせて作る。temperature 0 でも、モデルやサーバーによって出力が揺れることがあり、その揺れ自体が比べる材料になる。

### CLI(`evals/__main__.py`)

```text
python -m hibi.evals classification --classifier {fake,jev,llm} [--base-url URL] [--model NAME]
    [--label L] [--repeats N] [--max-cases N] [--concurrency N] [--dataset PATH] [--reports-dir PATH]
```

処理の順番には意味がある。

1. **評価データを読む:** 不正なら、モデルを呼ぶ前に止まる
2. **キーを確かめる:** 無ければ、モデルを呼ぶ前に止まる
3. **呼び出す回数を表示する:** 「ケース数 × repeats」。費用の見積もりの代わり
4. **run する**
5. **レポートを書き、2 つのパスを表示する**

終了コードは、0 が完了、2 が引数・評価データ・キーの不備、130 が中断(Ctrl-C)。中断したら何も書かない。途中までの結果を、正しい結果のように残さないため。

CLI は引数を読んで部品を順に呼ぶだけにする。判断はすべて部品の側に置き、テストは部品の単位で書く。`main(argv)` を直接呼べる形にし、テストで subprocess を使わない。

**迷いそうなところ**

- この Task では `--classifier llm` はまだ繋がない(Task 5)。指定されたら 2 を返す
- fake の baseline の指標は低くて正しい。fake は評価データの多くを `chat 0.5` にするので、仕組みが動くことの確認にだけ使う

---

## Task 5: LLM の分類器

**作るもの:** `ai/llm_classifier.py`、CLI の `--classifier llm`

**要点**

- **`CaptureClassifier` の Protocol をそのまま満たす。** 評価の runner も、将来の本番の切り替えも、Jev と同じ差し込み口で扱える。この週は `factory.py` に繋がない
- **client と分類器を分ける**(`llm_clarification.py` と同じ形)。client は「OpenAI 互換の API を呼び、文字列とトークン数を返す」だけ。分類器は「JSON を読み、`Classification` にする」だけ。テストは偽の client で、ネットワークなしに書ける
- **prompt は版で固定する。** 文を 1 文字でも変えたら、`CAPTURE_LLM_CLASSIFY_PROMPT_VERSION` を上げる。レポートの比較が「同じ prompt での比較」であることを保証するため。prompt の本文は plan の Task 5 にある
- **category の説明は、Jev の criteria と同じ文にする。** モデルの違いと、指示の違いを混ぜないため

出力の読み方:

| 出力 | 扱い |
| --- | --- |
| 正しい JSON、値が範囲内 | そのまま `Classification` にする。confidence は `Decimal(str(value))` |
| JSON として読めない、項目が欠ける、confidence や urgency が 0〜1 の外 | `category="unknown"`、`confidence=0` を返し、`invalid_outputs` を 1 増やす |
| 許可されていない category(`learning` など) | そのまま返す。`normalize_classification` が chat の確信度 0 に置き換える(本番と同じ) |
| timeout、接続の失敗、429、5xx | `ClassificationTimeoutError` |

**迷いそうなところ**

- **confidence はモデルの自己申告で、Jev の confidence とは性質が違う。** 閾値 0.70 でそのまま比べてよいかは、calibration の表で確かめる。LLM は高い confidence を出しがちで、閾値の手前で止まらないことが多い。それ自体が、この週に確かめたいことの 1 つ
- **`--base-url` を指定したときは、キーが空でも動かす。** 手元のサーバーはキーを確かめない。client には `"local"` を渡す

### 手元のモデルの動かし方

M4 / 16GB では、4bit の 7B モデルが目安。最初は Qwen2.5-7B-Instruct の 4bit 版を使う(日本語に強く、JSON の指示に従いやすい)。

```bash
# 別の端末でサーバーを起動する(OpenAI 互換。初回はモデルをダウンロードする)
uv tool run --from mlx-lm mlx_lm.server --model mlx-community/Qwen2.5-7B-Instruct-4bit --port 8080

# まず 5 件で、1 件あたりの時間を確かめる
just eval-classification --classifier llm \
  --base-url http://localhost:8080/v1 \
  --model mlx-community/Qwen2.5-7B-Instruct-4bit \
  --label local-qwen2.5-7b --max-cases 5
```

- `mlx_lm.server` が `response_format` の JSON モードに対応していない場合も、prompt で JSON を求めているので動く。形を守れなかった件数は `invalid_outputs` に出る
- JSON の形を強く守らせたいときは、llama.cpp の `llama-server`(JSON schema の制約に対応)に替えて比べてもよい。サーバーを替えたら、label を変えて別のレポートにする
- 速さとメモリは、モデルと設定で大きく変わる。数字は実測してからレポートに書く

---

## Task 6: hybrid 検索

**作るもの:** `modules/captures/search.py` の `rank_captures_by_hybrid`、`mode=hybrid`(types、service、router、OpenAPI の再生成)

**要点**

- **既存の 2 つの関数を呼んで、順位だけを使う。** スコアそのもの(TF-IDF とコサイン類似度)は尺度が違うので、足し合わせない。RRF は順位だけを使うので、尺度をそろえる必要がない
- **`score(d) = Σ 1 / (60 + rank(d))`、rank は 1 始まり。** `k = 60` は RRF の論文で使われ、広く使われている値。小さいほど上位を重く見る。v1 は固定し、変えるなら評価で決める
- **片方にしか出ない文書も残す。** キーワードでしか見つからない記録(固有名詞など)と、意味でしか見つからない記録(言い換え)の両方を拾うことが、hybrid の目的
- **所有者と状態の絞り込み、類似度 0 の除外は、既存の関数に任せる。** 同じ規則を 2 か所に書かない
- 同点は capture ID の昇順(既存の 2 方式と同じ)

**迷いそうなところ**

- API は `mode=hybrid` を受け付けるだけ。既定は `keyword` のまま、画面も変えない。既定を変えるかは Task 8 で評価の結果から決める
- `just openapi` の差分は、`mode` の enum に `hybrid` が増えるだけになるはず。それ以外が変わったら、意図しない変更を疑う

---

## Task 7: 検索の評価データと run

**作るもの:** `docs/ai/evals/capture-search-corpus-v1.jsonl`、`capture-search-queries-v1.jsonl`、`evals/search.py`、`provider_embedder.py` の次元の引数、CLI の `search`、`justfile` の `eval-search`

### 評価データ

- **文書は、1 人のユーザーが数週間に記録しそうな内容にする。** category が混ざり、似た記録(牛乳を買う、牛乳を飲んだ)が並ぶ状態にする。似た記録が無いと、順位の差が出ない
- **質問は、実際に探すときの言い方にする。** 記録をそのまま打つ(`exact`)より、「ミルク」「乳製品」「先週の飲み物」のような探し方が多い
- **正解は「その質問で見つかってほしい記録」をすべて。** 1 件に絞らない。Recall が意味を持つように

### run

- **DB を使わず、評価データを `SearchDocument` に変えて、本番の関数に渡す。** capture ID は `uuid5(NAMESPACE_URL, doc_id)` で決める。毎回同じ ID になり、同点の並び(ID 順)も再現する。user は `UUID(int=1)`、status は `completed`
- **文書の embedding は、run の最初に 1 回だけ作る。** 本番でも、記録の embedding は保存済みで、検索のたびに作るのは質問だけ。latency の比較を本番に近づけるため
- **latency は質問 1 件ごと、mode ごとに測る。** semantic と hybrid には、質問の embedding を作る時間が入る。ここが、キーワード検索との速さの差の大部分になる

### embedding の次元

- **`--dimensions` で次元を変えられるようにする。** `ProviderTextEmbedder` に `dimensions` の引数を足し、既定は今の 8 のまま(本番の動きは変わらない)
- 本番の `vector(8)` は、Week 8 で fake と揃えるために決めた値で、実際のモデルの品質には小さい。DB は変えずに、まず 8 次元と 256 次元の差を測る。差が大きければ、migration を伴う別の作業として提案する

```text
python -m hibi.evals search --embedder {fake,provider} [--dimensions N]
    [--label L] [--corpus PATH] [--queries PATH] [--reports-dir PATH]
```

**迷いそうなところ**

- 質問の embedding は、semantic と hybrid で 1 回ずつ作られる(hybrid が中で semantic を呼ぶため)。評価のために共有する工夫はしない。本番の関数をそのまま呼ぶ原則を優先する
- label の既定は `<embedder>-<dimensions>d`(例: `provider-256d`)。次元の違う run が、ファイル名で見分けられるように

---

## Task 8: 判断の記録と全ゲート

**やること:** 結果を [方針](./30-week10-5-evaluation-and-hybrid-search.md) の末尾に `## 結果と判断` として記録し、全ゲートを通す。

**要点**

- **数字が出てから結論を書く。** 結論から都合のよい数字を選ばない。判断の規則(hybrid の MRR と Recall@5 が、どちらも 2 方式以上なら既定にする)は、spec で先に決めてある
- 記録するのは次の 4 つ
  - 分類: Jev、商用の LLM、手元のモデルの正解率、macro-F1、聞き返しの F1、p50 latency、トークン数。calibration から見て、閾値 0.70 が妥当か
  - 検索: 3 方式の Recall@5、MRR、p50。既定を hybrid に変えるかの結論(変えるなら、画面の整理の作業で行う)
  - embedding の次元: 8 次元と 256 次元の semantic の差と、本番の次元を見直すかの提案
  - keyword の語の分け方: 改善前の数字を記録し、Task 9 で改善すると書く
- 各結論から、レポートのファイルへリンクする

---

## Task 9: keyword の語の分け方の改善(Task 8 の後)

**やること:** `tokenize_text` が、書き方の違いと英字を扱えない点を直し、改善の前後を評価で比べる。

**要点**

- **測ってから直す。** Task 7 の baseline と、Task 8 の記録を済ませた後に直す。先に直すと、直す前の数字が残らず、改善を示せない
- 今の分け方は、ひらがな、カタカナ、漢字、数字の連なりだけを語にする。そのため、英字(`Suica`、`Wi-Fi`)と半角カナ(`ﾗﾝﾁ`)は検索できず、全角の数字(`１２００`)は半角の `1200` と一致しない
- 直し方は、分ける前に NFKC 正規化と小文字化をかけ、英字の連なりも語にする。保存した索引は無く、本文をその場で分けているので、移行は要らない
- **2 段階で進める。** A は、NFKC 正規化と小文字化、英字を語にすること。B は、ひらがなをカタカナにそろえること。A を先に行い、結果を見てから B を行うか決める。B の効果は、評価データでは `こーひー` の 1 問だけで、その 1 問のために評価データが作られたように見えるのを避けるため。A と B は別の commit にして、効果を別々に測る
- B を行うときは、語に分けたあとで、ひらがなの語をカタカナにする。先にそろえると、ひらがなとカタカナの連なりが 1 つの語につながり、語の境目が変わる
- keyword の数字は、embedder に依存しない。まず `--embedder fake` で、API を呼ばずに確かめられる。hybrid への効き方を見るときだけ、provider で測り直す
- **直せないものは、直さない。** 読みと漢字(`ぎゅうにゅう` と `牛乳`)、別の言葉(`スイカ` と `Suica`)は、辞書か意味が要る。semantic 検索が受け持つ

**迷いそうなところ**

- `FakeTextEmbedder` の hash のベクトルも `tokenize_text` を使う。英字と全角を含まない文は、分け方が変わらないので、テストは変わらないはず。全テストを流して確かめる
- 評価データ v1 に、英字の質問は無い。改善の効果は、単体テストで確かめ、評価の数字に出るのは、半角カナと全角数字の 2 問だけ。英字も測るなら、v1 を残して v2 を足す

---

## テスト方針(全 Task 共通)

- **指標は、手で計算できる小さな入力で、値を固定して確かめる。** 期待値は、テストの中に計算式で書く(`(2 / 3 + 2 / 3 + 1.0) / 3` など)。どう求めたかが読めるように
- **run は stub の分類器と stub の clock で確かめる。** 時間とネットワークに依存しない。stub の分類器は、本文から答えを引く dict と、`TIMEOUT` で例外を投げる分岐だけを持つ
- **CLI は `main(argv)` を直接呼ぶ。** 出力先は `tmp_path`
- **外部の API を呼ぶテストは書かない。** 実モデルの確認は、レポートを作ること自体が確認になる
- **評価データのファイルも、テストで形と件数を確かめる。** 誰かがデータを壊したら、通常の pytest で気づける

## 次ステップ(画面の整理と UI)

画面の整理と UI の文書を作る。検索の既定を hybrid に変えるかは、このステップの結果を見て、検索欄の見直しと一緒に決める。

## 関連

- [Week 10.5 の方針](./30-week10-5-evaluation-and-hybrid-search.md)
- [plan](../superpowers/plans/2026-11-23-week10-5-evaluation-and-hybrid-search.md)
- [Week 5: Jev の分類](./23-week5-jev-system-one.md)
- [Week 6: LLM](./24-week6-llm-system-two.md)
- [Week 8: 検索](./26-week8-search.md)
- [現状アーキテクチャ](./29-current-architecture.md)
