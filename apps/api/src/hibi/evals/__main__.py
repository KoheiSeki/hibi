"""評価の CLI。`python -m hibi.evals` で動かす。

評価データを本番と同じ経路で分類器に通し、指標を Markdown と JSON のレポートに書く。
分類器を呼ぶ前に、引数、評価データ、キー、git の状態をすべて確かめる。モデルの呼び出しは
費用と時間がかかるため、呼んだ後で失敗するとそれが無駄になる。

メッセージは stderr に、書いたレポートのパスは stdout に出す。パスだけを別のコマンドに
渡せるようにするため。
"""

import argparse
import asyncio
import sys
from collections.abc import Sequence
from dataclasses import asdict, dataclass, replace
from datetime import datetime
from pathlib import Path

from hibi.ai.classification import CAPTURE_QUESTION_VERSION, CaptureClassifier
from hibi.ai.fake_classifier import FakeCaptureClassifier
from hibi.ai.jev_classifier import JEV_MODEL, JevCaptureClassifier
from hibi.ai.llm_classifier import (
    CAPTURE_LLM_CLASSIFY_PROMPT_VERSION,
    LlmCaptureClassifier,
    SdkClassificationClient,
)
from hibi.core.config import get_settings
from hibi.evals.classification import run_classification
from hibi.evals.constants import CLASSIFICATION_DATASET, REPO_ROOT, REPORTS_DIR
from hibi.evals.datasets import (
    ClassificationCase,
    DatasetError,
    LoadedDataset,
    load_classification_cases,
)
from hibi.evals.report import (
    RunMetadata,
    base_url_host,
    dataset_ref,
    git_state,
    validate_label,
    write_classification_report,
)

# 終了コード。2 は argparse が引数の形の誤りで返す値に揃え、「実行する前の誤り」を
# 1 つの値にまとめる。130 は 128 + SIGINT (2) で、shell が Ctrl-C の中断に使う慣習の値
_EXIT_OK = 0
_EXIT_USAGE = 2
_EXIT_INTERRUPTED = 130

_CLASSIFIER_FAKE = "fake"
_CLASSIFIER_JEV = "jev"
_CLASSIFIER_LLM = "llm"
_CLASSIFIERS = (_CLASSIFIER_FAKE, _CLASSIFIER_JEV, _CLASSIFIER_LLM)

# --concurrency の既定値。手元のサーバー(--base-url を指定したとき)は、並べて呼んでも
# 速くならず、メモリを使うだけなので 1 にする
_DEFAULT_CONCURRENCY = 4
_LOCAL_SERVER_CONCURRENCY = 1


@dataclass(frozen=True, slots=True)
class _CallConditions:
    """分類器の呼び出しの条件。分類器によって変わる、metadata の項目をまとめたもの。

    4 つを tuple で返すと、同じ `str | None` の項目を取り違えても気づけない。名前を
    付けて、`RunMetadata` の同じ名前の項目に、そのまま渡せるようにする。

    Attributes:
        model: モデル名。モデルを選ばない実装 (fake) なら None。
        base_url_host: 呼んだ API の host と port。API を指定しない実装なら None。
        prompt_version: prompt か question の版。版を持たない実装なら None。
        temperature: 生成の temperature。指定しない実装なら None。
    """

    model: str | None
    base_url_host: str | None
    prompt_version: str | None
    temperature: float | None


def main(argv: Sequence[str] | None = None) -> int:
    """評価の CLI を動かし、終了コードを返す。

    分類器を呼ぶ前に、評価データ、label、キー、git の状態をすべて確かめる。呼び出した
    後で誤りに気づくと、モデルの呼び出しの費用と時間が無駄になるため。どれかが不正なら、
    理由を stderr に出して 2 を返す。

    Ctrl-C で止めたときは、途中までの結果をレポートにせず、130 を返す。一部のケース
    だけで計算した指標が、全体の結果のように残るのを避けるため。

    Args:
        argv: コマンドラインの引数。None なら `sys.argv[1:]` を使う。テストから
            引数を渡せるようにするため。

    Returns:
        終了コード。0 は完了、2 は実行する前の誤り、130 は中断。
    """

    args = _build_parser().parse_args(argv)
    if (reason := _invalid_argument(args)) is not None:
        return _fail(reason)

    try:
        dataset = _load_cases(args.dataset, args.max_cases)
    except (DatasetError, FileNotFoundError) as error:
        return _fail(str(error))

    if (reason := _missing_setting(args)) is not None:
        return _fail(reason)

    started_at = datetime.now().astimezone()
    try:
        metadata = _build_metadata(args, dataset, started_at=started_at)
    except (RuntimeError, FileNotFoundError, ValueError) as error:
        return _fail(str(error))

    classifier = _build_classifier(args)

    calls = len(dataset.cases) * args.repeats
    print(
        f"classifying {len(dataset.cases)} cases x {args.repeats} = {calls} calls", file=sys.stderr
    )

    try:
        result = asyncio.run(
            run_classification(
                dataset.cases, classifier, repeats=args.repeats, concurrency=_concurrency(args)
            )
        )
    except KeyboardInterrupt:
        print("interrupted; no report was written", file=sys.stderr)
        return _EXIT_INTERRUPTED

    md_path, json_path = write_classification_report(
        metadata=metadata,
        metrics=result.metrics,
        cases=[asdict(prediction) for prediction in result.predictions],
        reports_dir=args.reports_dir,
    )
    print(md_path)
    print(json_path)

    return _EXIT_OK


def _build_parser() -> argparse.ArgumentParser:
    """評価の CLI の引数の読み方を決めた parser を作る。

    評価の種類を subcommand にする。今は classification だけだが、検索の評価
    (search) を同じ CLI に足すため。

    --label には既定値を付けない。既定は --classifier の名前で、2 つを読んだ後でないと
    決められないため、`_label` で決める。--concurrency も同じ理由で既定値を付けず、
    `_concurrency` で決める。--dataset と
    --reports-dir の既定は、リポジトリの中の評価データとレポートの置き場所。

    引数の誤り (必須の引数が無い、--classifier の値が違う、数が読めない) は、
    parser が使い方を stderr に出して、終了コード 2 で止める。

    Returns:
        引数の parser。
    """

    parser = argparse.ArgumentParser(
        prog="python -m hibi.evals",
        description="Evaluate Hibi's AI features against versioned datasets.",
    )
    suites = parser.add_subparsers(dest="suite", required=True)
    classification = suites.add_parser(
        "classification",
        help="evaluate the capture classifier",
    )
    classification.add_argument(
        "--classifier",
        choices=_CLASSIFIERS,
        required=True,
        help="the classifier to evaluate",
    )
    classification.add_argument(
        "--base-url",
        help="the API base URL for --classifier llm, e.g. http://localhost:8080/v1",
    )
    classification.add_argument(
        "--model",
        help="the model name for --classifier llm",
    )
    classification.add_argument(
        "--label",
        help="the run name used in the report file name (default: the classifier name)",
    )
    classification.add_argument(
        "--repeats",
        type=int,
        default=1,
        help="how many times to classify each case; 2 or more adds the mean and spread",
    )
    classification.add_argument(
        "--max-cases",
        type=int,
        help="evaluate only the first N cases, for a quick check",
    )
    classification.add_argument(
        "--concurrency",
        type=int,
        default=None,
        help="how many classifier calls to run at once (default: 1 with --base-url, else 4)",
    )
    classification.add_argument(
        "--dataset",
        type=Path,
        default=CLASSIFICATION_DATASET,
        help="the classification dataset (JSONL)",
    )
    classification.add_argument(
        "--reports-dir",
        type=Path,
        default=REPORTS_DIR,
        help="where to write the reports",
    )
    return parser


def _fail(message: str) -> int:
    """実行する前の誤りを stderr に出し、終了コード 2 を返す。

    引数、評価データ、キー、git の状態の誤りを、同じ出し方と同じ終了コードにまとめる。
    main で `return _fail(reason)` と 1 行で止められるようにするため。

    stdout には出さない。stdout はレポートのパスだけにして、他のコマンドに渡せるように
    するため。先頭に `error:` を付けるのは、argparse が引数の誤りに付ける形と揃えるため。

    Args:
        message: 止めた理由。どの引数やファイルが原因かが分かる文にする。

    Returns:
        終了コード 2。
    """

    print(f"error: {message}", file=sys.stderr)
    return _EXIT_USAGE


def _invalid_argument(args: argparse.Namespace) -> str | None:
    """引数の値が使えなければ、その理由を返す。使えるなら None。

    parser は数として読めるかまでしか確かめないので、範囲はここで確かめる。
    --repeats が 0 だと評価が 1 回も流れず、--concurrency が 0 だと、分類器を
    呼ぶ順番が永遠に回ってこないため。

    label は、ファイル名を決める report_paths より前に確かめる。
    """

    if args.repeats < 1:
        return "--repeats must be 1 or more"
    if args.concurrency is not None and args.concurrency < 1:
        return "--concurrency must be 1 or more"
    if args.max_cases is not None and args.max_cases < 1:
        return "--max-cases must be 1 or more"
    if args.classifier == _CLASSIFIER_LLM and args.base_url is not None and not args.model:
        return (
            "--model is required with --base-url; "
            "HIBI_OPEN_AI_MODEL names the default API's model, not this server's"
        )

    try:
        validate_label(_label(args))
    except ValueError as error:
        return str(error)
    return None


def _load_cases(path: Path, max_cases: int | None) -> LoadedDataset[ClassificationCase]:
    """分類の評価データを読み、--max-cases があれば先頭の N 件だけにする。

    件数を絞っても、sha256 はファイル全体の hash のまま残す。レポートに残すのは
    「どのファイルを読んだか」で、同じファイルの先頭 N 件なら、hash と件数から
    同じ条件の run だと分かるため。

    読めないときの例外はそのまま投げ、終了コード 2 にするかは main が決める。
    メッセージ (ファイル名と行番号) をそのまま stderr に出せるようにするため。

    Args:
        path: 評価データのパス。
        max_cases: 評価する件数の上限。None なら全件。

    Returns:
        評価に使うケースと、ファイル全体の hash。

    Raises:
        DatasetError: 評価データの形が不正なとき。
        FileNotFoundError: ファイルが無いとき。
    """

    dataset = load_classification_cases(path)
    if max_cases is None:
        return dataset
    return replace(dataset, cases=dataset.cases[:max_cases])


def _missing_setting(args: argparse.Namespace) -> str | None:
    """選んだ分類器に要るキーかモデルが、設定と引数に無ければ、その理由を返す。揃っていれば None。

    分類器を作る前、評価データを読んだ後に確かめる。キーが無いまま始めると、
    1 件目の呼び出しで認証の誤りになり、全ケースが失敗として数えられたレポートが
    残ってしまう。モデルが無いまま始めると、空のモデル名で呼んだ API が 400 で拒否し、
    最初の 1 件で評価が止まるため。

    空白だけの値も、無いものとして扱う。.env に `HIBI_JEV_API_KEY= ` と書いた
    ときに、設定したつもりのまま認証の誤りになるのを防ぐため。

    llm は、`--base-url` を指定したときは、ここでは何も確かめない。手元のサーバー
    (`mlx_lm.server` など) はキーを見ないため。モデルは、`--base-url` があるとき
    `--model` を必須にしており、それは引数だけで分かる確認なので `_invalid_argument` が
    行う。`--base-url` が無いときは、キー (`HIBI_OPEN_AI_API_KEY`)、モデル
    (`--model` か `HIBI_OPEN_AI_MODEL`) の順に確かめる。両方が無いときは、先に確かめた
    キーの理由を返す。

    Args:
        args: 読んだ引数。--classifier で、どの設定が要るかを決める。

    Returns:
        足りない設定の名前 (環境変数名か引数名) を含む理由。fake は何も要らないので、
        常に None。
    """

    setting = get_settings()
    if args.classifier == _CLASSIFIER_LLM and args.base_url is None:
        if not setting.open_ai_api_key.get_secret_value().strip():
            return (
                "HIBI_OPEN_AI_API_KEY is required for --classifier llm unless --base-url is given"
            )
        if not args.model and not setting.open_ai_model.strip():
            return "--model or HIBI_OPEN_AI_MODEL is required for --classifier llm"

    if args.classifier == _CLASSIFIER_JEV and not setting.jev_api_key.get_secret_value().strip():
        return "HIBI_JEV_API_KEY is required for --classifier jev"
    return None


def _build_metadata(
    args: argparse.Namespace,
    dataset: LoadedDataset[ClassificationCase],
    *,
    started_at: datetime,
) -> RunMetadata:
    """分類の run の条件を、レポートに残す metadata にまとめる。

    分類器を呼ぶ前に作る。git の状態や base URL の誤りに、モデルを呼んだ後で
    気づくと、呼び出しの費用と時間が無駄になるため。

    git の状態は、分類器を呼ぶ前に読む。run の途中で commit や変更をしても、
    評価したときのコードを指すようにするため。

    分類器ごとに変わる項目 (model、base_url_host、prompt_version、temperature) は、
    `_call_conditions` が決める。ここでは、どの分類器でも同じ項目だけを集める。

    Args:
        args: 読んで確かめた引数。
        dataset: 読み込んだ評価データ。パスと hash をレポートに残す。
        started_at: run を始めた時刻。main が timezone 付きで決め、ファイル名の
            日付と metadata で同じ値を使う。

    Returns:
        run の条件。

    Raises:
        RuntimeError: git が失敗したとき (リポジトリの外で動かしたなど)。
        FileNotFoundError: git のコマンドが無いとき。
        ValueError: --base-url から host を取り出せないとき。
    """

    git_sha, git_dirty = git_state(REPO_ROOT)
    datasets = dataset_ref(dataset.path, dataset.sha256, repo_root=REPO_ROOT)
    conditions = _call_conditions(args)

    return RunMetadata(
        suite=args.suite,
        label=_label(args),
        started_at=started_at,
        git_sha=git_sha,
        git_dirty=git_dirty,
        datasets=(datasets,),
        implementation=args.classifier,
        model=conditions.model,
        base_url_host=conditions.base_url_host,
        prompt_version=conditions.prompt_version,
        temperature=conditions.temperature,
        repeats=args.repeats,
    )


def _label(args: argparse.Namespace) -> str:
    """run の名前を返す。--label が無ければ --classifier の名前を使う。"""

    return args.label or args.classifier


def _build_classifier(args: argparse.Namespace) -> CaptureClassifier:
    """--classifier で選んだ分類器を作る。

    本番の `build_capture_classifier` は使わない。本番はキーが無ければ黙って fake に
    切り替えるので、評価で使うと、jev を測ったつもりで fake のレポートが残るため。
    評価では、指定した実装をそのまま作る。キーの確認は、これを呼ぶ前に main が行う。

    分類器を作る処理を 1 つの関数に分けているのは、テストで差し替えるため。
    テストはこの関数を差し替え、外部の API を呼ばずに CLI 全体を通す。

    Args:
        args: 読んで確かめた引数。--classifier で実装を選ぶ。

    Returns:
        評価する分類器。
    """

    classifier = args.classifier
    if classifier == _CLASSIFIER_JEV:
        return JevCaptureClassifier()
    elif classifier == _CLASSIFIER_LLM:
        return LlmCaptureClassifier(
            SdkClassificationClient(base_url=args.base_url, model=args.model)
        )
    else:
        return FakeCaptureClassifier()


def _call_conditions(args: argparse.Namespace) -> _CallConditions:
    """選んだ分類器の、モデル、接続先、prompt の版、temperature を決める。

    llm は、引数を優先し、無ければ設定の値を使う。`--base-url` を省いたときも、
    実際に呼ぶ設定の接続先の host をレポートに残す。残さないと、どの API で測った
    結果か分からなくなるため。設定の URL が空のときは、None にする。空の文字列を
    `base_url_host` に渡すと `ValueError` になり、SDK の既定の接続先で測る場合まで
    止まってしまう。

    jev は、モデルと question の版を固定の値で残す。接続先は SDK が決めるので、残さない。
    fake は、どれも持たないので、すべて None にする。

    Args:
        args: 読んで確かめた引数。

    Returns:
        metadata に残す、呼び出しの条件。

    Raises:
        ValueError: --base-url から host を取り出せないとき。
    """

    classifier = args.classifier
    if classifier == _CLASSIFIER_JEV:
        return _CallConditions(
            model=JEV_MODEL,
            base_url_host=None,
            prompt_version=CAPTURE_QUESTION_VERSION,
            temperature=None,
        )
    elif classifier == _CLASSIFIER_LLM:
        return _CallConditions(
            model=args.model or get_settings().open_ai_model,
            base_url_host=base_url_host(args.base_url or get_settings().open_ai_base_url or None),
            prompt_version=CAPTURE_LLM_CLASSIFY_PROMPT_VERSION,
            temperature=0.0,
        )
    else:
        return _CallConditions(
            model=None,
            base_url_host=None,
            prompt_version=None,
            temperature=None,
        )


def _concurrency(args: argparse.Namespace) -> int:
    """同時に呼ぶ回数を返す。--concurrency が無ければ、接続先から既定値を決める。

    `--base-url` を指定したときは、手元のサーバーに向けていることが多い。手元のサーバーは
    並べて呼んでも速くならず、メモリを使うだけなので、1 にする。商用の API に向けるときは、
    `--concurrency` を指定すれば上げられる。
    """

    if args.concurrency is not None:
        return args.concurrency
    return _LOCAL_SERVER_CONCURRENCY if args.base_url is not None else _DEFAULT_CONCURRENCY


if __name__ == "__main__":
    raise SystemExit(main())
