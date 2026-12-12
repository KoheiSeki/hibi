import asyncio
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import asdict, dataclass

from misura.ai.classification import (
    CAPTURE_CATEGORIES,
    CAPTURE_CATEGORY_ORDER,
    CAPTURE_QUESTION_VERSION,
    CallUsage,
    CaptureClassifier,
    ClassificationTimeoutError,
)
from misura.ai.usage import LlmUsage
from misura.evals.constants import DISPUTED_TAG
from misura.evals.datasets import ClassificationCase
from misura.evals.metrics import (
    CalibrationBin,
    LabelScores,
    accuracy,
    binary_scores,
    calibration_bins,
    confusion_matrix,
    macro_f1,
    mean_and_std,
    per_label_scores,
    percentile,
)
from misura.modules.captures.constants import CAPTURE_ROUTE_CLARIFY
from misura.modules.captures.policies import decide_capture_route, normalize_classification

PREDICTION_ERROR_CATEGORY = "error"
PREDICTION_ERROR_TIMEOUT = "timeout"


@dataclass(frozen=True, slots=True)
class ClassificationPrediction:
    """1 つのケースを、1 回分類した結果。

    repeats が 2 以上なら、同じケースについて repeat ごとに 1 件ずつできる。
    分類器が時間切れになったケースも、失敗として 1 件に数える。失敗を予測から外すと、
    正解率が実際より高く見えてしまうため。

    Attributes:
        case_id: 評価データのケースの ID。
        repeat: 何回目の実行か。1 始まり。
        category: 正規化した後の category。本番と同じく `normalize_classification` を通すので、
            未知の category は chat になる。失敗したなら "error"。
        confidence: 正規化した後の確信度。失敗したなら None。
        route: `decide_capture_route` が決めた route。確信度が閾値未満なら clarify。
            失敗したなら None。
        latency_ms: 分類器の呼び出しにかかった時間 (ミリ秒)。失敗したケースも測る。
            時間切れの遅い呼び出しを外すと、p95 が実際より良く見えるため。
        error: 失敗の理由。時間切れなら "timeout"。成功したなら None。
        usage: 呼び出しのトークン数。分類器が usage を返さなければ None。手元のモデルのように、
            usage は返したがトークン数不明なら CallUsage(None, None) になり、呼び出しとして数える。
            失敗したケースは None。
        invalid_output: 分類器が読めない答えを返したなら True。正規化する前の category が
            CAPTURE_CATEGORIES に無いときで、失敗したケースは False。
    """

    case_id: str
    repeat: int
    category: str
    confidence: float | None
    route: str | None
    latency_ms: float
    error: str | None
    usage: CallUsage | None
    invalid_output: bool


@dataclass(frozen=True, slots=True)
class ClassificationRunResult:
    """分類の評価の run 1 回分の結果。レポートの Markdown と JSON の元になる。

    Attributes:
        predictions: すべての予測。repeat の順に並び、同じ repeat の中は評価データの順。
            disputed のケースも含める。指標からは外すが、レポートで何と予測したかは確かめたいため。
        metrics: 集計した指標。disputed のケースは含めない。値はすべて JSON に
            そのまま書ける型 (dataclass は asdict 済み)。key はプランの Task 4 を参照。
    """

    predictions: tuple[ClassificationPrediction, ...]
    metrics: dict[str, object]


@dataclass(frozen=True, slots=True)
class _CoreScores:
    """全体と repeat ごとの両方で計算する、主な指標。

    Attributes:
        accuracy: 正解率。失敗は不正解として数える。
        macro_f1: label ごとの F1 の平均。
        per_label: label ごとの precision、recall、F1。CAPTURE_CATEGORY_ORDER の順。
        clarify: 聞き返しの precision、recall、F1。失敗を除いて計算する。
    """

    accuracy: float
    macro_f1: float
    per_label: dict[str, LabelScores]
    clarify: LabelScores


async def run_classification(
    cases: Sequence[ClassificationCase],
    classifier: CaptureClassifier,
    *,
    repeats: int = 1,
    concurrency: int = 4,
    clock: Callable[[], float] = time.perf_counter,
) -> ClassificationRunResult:
    """評価データの全ケースを分類器に通し、予測と指標をまとめる。

    本番と同じ経路を通す。分類器の結果を `normalize_classification` で正規化し、
    `decide_capture_route` で route を決める。評価のための別の実装を作ると、
    本番とずれた部分を測ってしまうため。

    分類器の時間切れは、そのケースの失敗として数え、run を続ける。それ以外の例外は
    run を止める。設定の誤りや分類器の不具合を、失敗の件数に紛れさせないため。

    Args:
        cases: 評価するケース。disputed のケースも渡してよい。予測は作るが、指標からは外す。
        classifier: 評価する分類器。
        repeats: 同じケースを分類する回数。2 以上なら、指標の平均と標準偏差も出す。
        concurrency: 同時に呼び出す数の上限。API の rate limit や、手元のモデルの
            負荷に合わせて絞る。
        clock: 秒を返す時計。テストで時間を決めて測れるように、差し替えられるようにする。

    Returns:
        予測と指標。予測は repeat の順で、同じ repeat の中は cases の順。

    Raises:
        Exception: 分類器が時間切れ以外の例外を投げたとき。その例外をそのまま投げる。
    """

    semaphore = asyncio.Semaphore(concurrency)
    predictions = tuple(
        await asyncio.gather(
            *(
                _classify_once(case, repeat, classifier, semaphore=semaphore, clock=clock)
                for repeat in range(1, repeats + 1)
                for case in cases
            )
        )
    )
    metrics = _summarize(cases, predictions, repeats=repeats)
    return ClassificationRunResult(predictions=predictions, metrics=metrics)


async def _classify_once(
    case: ClassificationCase,
    repeat: int,
    classifier: CaptureClassifier,
    *,
    semaphore: asyncio.Semaphore,
    clock: Callable[[], float],
) -> ClassificationPrediction:
    """1 つのケースを 1 回分類し、本番と同じ経路で route まで決めて、予測にする。

    分類器の結果は、本番と同じく `normalize_classification` で正規化し、
    `decide_capture_route` で route を決める。不正な出力かどうかは、正規化する前の
    category で判定する。正規化すると chat に置き換わり、区別できなくなるため。

    時計は semaphore に入った後に読む。順番を待っている時間は分類器の速さではなく、
    含めると concurrency を絞っただけで latency が悪く見えるため。時間切れのときも
    latency を測り、失敗の予測にする。それ以外の例外は受け取らずに上へ流し、run を止める。

    Args:
        case: 分類するケース。
        repeat: 何回目の実行か。1 始まり。
        classifier: 評価する分類器。
        semaphore: 同時に呼び出す数を絞る。run_classification が作って、全ケースで共有する。
        clock: 秒を返す時計。呼び出しの前と後の 2 回だけ読む。

    Returns:
        このケースの予測。時間切れなら category は "error"、error は "timeout"。

    Raises:
        Exception: 分類器が時間切れ以外の例外を投げたとき。その例外をそのまま投げる。
    """

    async with semaphore:
        started = clock()

        try:
            classification = await classifier.classify_capture(
                case.raw_text, question_version=CAPTURE_QUESTION_VERSION
            )
        except ClassificationTimeoutError:
            return ClassificationPrediction(
                case_id=case.case_id,
                repeat=repeat,
                category=PREDICTION_ERROR_CATEGORY,
                confidence=None,
                route=None,
                latency_ms=(clock() - started) * 1000,
                error=PREDICTION_ERROR_TIMEOUT,
                usage=None,
                invalid_output=False,
            )
        latency_ms = (clock() - started) * 1000

    invalid_output = classification.category not in CAPTURE_CATEGORIES
    normalized_classification = normalize_classification(classification)
    route = decide_capture_route(
        category=normalized_classification.category,
        confidence=normalized_classification.confidence,
    )
    usage = classification.usage
    return ClassificationPrediction(
        case_id=case.case_id,
        repeat=repeat,
        category=normalized_classification.category,
        confidence=float(normalized_classification.confidence),
        route=route,
        latency_ms=latency_ms,
        error=None,
        usage=usage,
        invalid_output=invalid_output,
    )


def _summarize(
    cases: Sequence[ClassificationCase],
    predictions: tuple[ClassificationPrediction, ...],
    *,
    repeats: int,
) -> dict[str, object]:
    """予測とケースから、レポートに出す指標をまとめる。

    disputed のケースは、正解に迷いがあるので指標から外し、件数だけを数える。
    失敗 (時間切れ) は不正解として正解率に入れる。外すと、正解率が実際より高く見えるため。
    clarify と calibration は、失敗を除いて計算する。失敗には route も confidence も無いため。
    latency と usage は、disputed も失敗も含めた全部の予測で数える。速さと費用は、
    正解かどうかに関係なく、実際にかかったものだから。

    repeats が 2 以上なら、正解率、macro-F1、clarify の F1 を repeat ごとに計算し、
    平均と標準偏差も出す。表の詳細は、全 repeat の予測を合わせて作る。

    Args:
        cases: 評価したケース。予測の case_id から、正解と tags を引くのに使う。
        predictions: すべての予測。
        repeats: 同じケースを分類した回数。

    Returns:
        指標の dict。値はすべて JSON にそのまま書ける型。
    """

    cases_by_id = {case.case_id: case for case in cases}
    scored = [p for p in predictions if DISPUTED_TAG not in cases_by_id[p.case_id].tags]
    overall = _core_scores(scored, cases_by_id)
    expected, predicted = _category_pairs(scored, cases_by_id)

    return {
        "accuracy": overall.accuracy,
        "macro_f1": overall.macro_f1,
        "failures": sum(p.error is not None for p in scored),
        "disputed": sum(DISPUTED_TAG in case.tags for case in cases),
        "invalid_outputs": sum(p.invalid_output for p in scored),
        "per_label": {label: asdict(scores) for label, scores in overall.per_label.items()},
        "confusion_matrix": confusion_matrix(expected, predicted, labels=CAPTURE_CATEGORY_ORDER),
        "clarify": asdict(overall.clarify),
        "calibration": [
            asdict(calibration_bin) for calibration_bin in _calibration(scored, cases_by_id)
        ],
        "by_tag": _accuracy_by_tag(scored, cases_by_id),
        **_latency_percentiles(predictions),
        "usage": _total_usage(predictions),
        **_per_repeat_spread(scored, cases_by_id, repeats=repeats),
    }


def _core_scores(
    predictions: Sequence[ClassificationPrediction], cases_by_id: Mapping[str, ClassificationCase]
) -> _CoreScores:
    """accuracy、macro-F1、label ごとの指標、clarifyの指標を返す。全体と repeat ごとの両方で使う。

    predictions は、disputed を除いた予測を渡す。clarify の F1 は、さらに失敗を除いて計算する。
    """

    succeeded = [p for p in predictions if p.error is None]

    expected, predicted = _category_pairs(predictions, cases_by_id)
    label_scores = per_label_scores(expected, predicted, labels=CAPTURE_CATEGORY_ORDER)
    should_clarify = [cases_by_id[p.case_id].should_clarify for p in succeeded]
    clarified = [p.route == CAPTURE_ROUTE_CLARIFY for p in succeeded]

    return _CoreScores(
        accuracy=accuracy(expected, predicted),
        macro_f1=macro_f1(label_scores),
        per_label=label_scores,
        clarify=binary_scores(should_clarify, clarified),
    )


def _category_pairs(
    predictions: Sequence[ClassificationPrediction], cases_by_id: Mapping[str, ClassificationCase]
) -> tuple[list[str], list[str]]:
    """予測ごとの、正解の category と予測した category の列を返す。"""

    expected = [cases_by_id[p.case_id].expected_category for p in predictions]
    predicted = [p.category for p in predictions]
    return (expected, predicted)


def _accuracy_by_tag(
    predictions: Sequence[ClassificationPrediction],
    cases_by_id: Mapping[str, ClassificationCase],
) -> dict[str, dict[str, float]]:
    """tag ごとの正解率を返す。tag の名前の順に並べる。

    1 つのケースが複数の tag を持つなら、それぞれの tag に数える。tag ごとに、
    その種類のケースで何割当たったかを独立に見るため。失敗は不正解として数える。
    tag の順番を評価データの並びに任せると、ケースを並べ替えただけで表の並びが
    変わるので、名前の順にする。

    Args:
        predictions: 予測。disputed を除いたものを渡す。
        cases_by_id: case_id からケースを引く表。

    Returns:
        tag ごとの正解率と件数の dict。
    """

    pairs_by_tag: dict[str, list[tuple[str, str]]] = {}
    for p in predictions:
        case = cases_by_id[p.case_id]
        for tag in case.tags:
            pairs_by_tag.setdefault(tag, []).append((case.expected_category, p.category))
    return {
        tag: {
            "accuracy": accuracy(
                [expected for expected, _ in pairs], [predicted for _, predicted in pairs]
            ),
            "cases": len(pairs),
        }
        for tag, pairs in sorted(pairs_by_tag.items())
    }


def _latency_percentiles(
    predictions: Sequence[ClassificationPrediction],
) -> dict[str, float | None]:
    """分類器の呼び出しにかかった時間の p50 と p95 を返す。

    disputed も失敗も含めた全部の予測で数える。速さは正解かどうかに関係なく、
    実際にかかったものだから。時間切れの遅い呼び出しを外すと、p95 が実際より
    良く見えるため、失敗も外さない。

    Args:
        predictions: すべての予測。

    Returns:
        `latency_p50_ms` と `latency_p95_ms` の dict。予測が無ければ、どちらも None。
    """

    latencies = [p.latency_ms for p in predictions]
    return {
        "latency_p50_ms": percentile(latencies, 50.0),
        "latency_p95_ms": percentile(latencies, 95.0),
    }


def _total_usage(predictions: Sequence[ClassificationPrediction]) -> dict[str, object] | None:
    """予測ごとの使用量を足して、呼び出し回数とトークン数の合計を返す。

    disputed も含めた全部の予測で数える。正解率からは外したケースでも、
    費用は実際にかかっているため。usage が None の予測 (usage を返さない分類器、
    時間切れ) は数えない。`CallUsage(None, None)` の予測は、トークン数が不明な
    呼び出しとして数え、合計のトークン数も None にする。不明な回を 0 として足すと、
    実際より少ない合計を、正しい値のように見せてしまうため。

    Args:
        predictions: すべての予測。

    Returns:
        `LlmUsage` を asdict した dict。usage のある予測が 1 件も無ければ None。
        None にするのは、「使用量を記録しない分類器」と「呼び出しが 0 回」を、
        レポートで区別するため。
    """

    call_usages = [p.usage for p in predictions if p.usage is not None]
    if not call_usages:
        return None
    total = LlmUsage()
    for usage in call_usages:
        total.add(input_tokens=usage.input_tokens, output_tokens=usage.output_tokens)
    return asdict(total)


def _calibration(
    predictions: Sequence[ClassificationPrediction],
    cases_by_id: Mapping[str, ClassificationCase],
) -> list[CalibrationBin]:
    """confidence の区間ごとに、予測の件数と正解率を数える。

    confidence の無い予測 (時間切れ) は除く。confidence と正誤は、同じ予測から
    1 つの組として作る。別々に絞り込むと、2 つの列の並びがずれて、ほかの予測の
    正誤と組になってしまうため。正誤は、正規化した後の category で判定する。
    本番も、正規化した後の値で route を決めるため。

    Args:
        predictions: 予測。disputed を除いたものを渡す。
        cases_by_id: case_id からケースを引く表。

    Returns:
        区間の下限の順に並んだ、10 個の区間。件数が 0 の区間も含める。
    """

    calibration_pairs = [
        (p.confidence, p.category == cases_by_id[p.case_id].expected_category)
        for p in predictions
        if p.confidence is not None
    ]
    confidences = [confidence for confidence, _ in calibration_pairs]
    correct = [is_correct for _, is_correct in calibration_pairs]
    return calibration_bins(confidences, correct)


def _per_repeat_spread(
    predictions: Sequence[ClassificationPrediction],
    cases_by_id: Mapping[str, ClassificationCase],
    *,
    repeats: int,
) -> dict[str, float]:
    """repeat ごとに主な指標を計算し、その平均と標準偏差を返す。

    同じ評価を流し直したときに、指標がどれだけ揺れるかを見るためのもの。LLM の分類器は、
    同じ入力でも答えが変わることがあり、1 回の結果だけでは、たまたま良かったのか
    悪かったのかが分からないため。repeats が 1 なら、ばらつきは測れないので、空の
    dict を返す。

    Args:
        predictions: 予測。disputed を除いたものを渡す。
        cases_by_id: case_id からケースを引く表。
        repeats: 同じケースを分類した回数。

    Returns:
        `accuracy_mean`、`accuracy_std`、`macro_f1_mean`、`macro_f1_std`、`clarify_f1_mean`、
        `clarify_f1_std` の dict。repeats が 1 なら空。
    """

    if repeats < 2:
        return {}
    per_repeat = [
        _core_scores([p for p in predictions if p.repeat == repeat], cases_by_id)
        for repeat in range(1, repeats + 1)
    ]

    accuracy_mean, accuracy_std = mean_and_std([scores.accuracy for scores in per_repeat])
    macro_f1_mean, macro_f1_std = mean_and_std([scores.macro_f1 for scores in per_repeat])
    clarify_f1_mean, clarify_f1_std = mean_and_std([scores.clarify.f1 for scores in per_repeat])
    return {
        "accuracy_mean": accuracy_mean,
        "accuracy_std": accuracy_std,
        "macro_f1_mean": macro_f1_mean,
        "macro_f1_std": macro_f1_std,
        "clarify_f1_mean": clarify_f1_mean,
        "clarify_f1_std": clarify_f1_std,
    }
