import asyncio
import hashlib
import json
from collections.abc import Iterator
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import ClassVar

import pytest

import misura.evals.__main__ as cli
from misura.ai.classification import (
    CAPTURE_QUESTION_VERSION,
    CallUsage,
    Classification,
    ClassificationTimeoutError,
)
from misura.ai.jev_classifier import JEV_MODEL, JevCaptureClassifier
from misura.ai.llm_classifier import CAPTURE_LLM_CLASSIFY_PROMPT_VERSION
from misura.core.config import get_settings
from misura.evals.classification import (
    ClassificationRunResult,
    run_classification,
)
from misura.evals.datasets import ClassificationCase
from misura.evals.report import RunMetadata, base_url_host, render_classification_markdown

_TIMEOUT = "TIMEOUT"


class _StubClassifier:
    """本文から決まった答えを返す分類器。`TIMEOUT` は時間切れにする。"""

    def __init__(
        self,
        answers: dict[str, tuple[str, str]],
        *,
        usage: dict[str, CallUsage] | None = None,
    ) -> None:
        self._answers = answers
        self._usage = usage or {}
        self.calls: list[str] = []

    async def classify_capture(self, text: str, *, question_version: str) -> Classification:
        self.calls.append(text)
        if text == _TIMEOUT:
            raise ClassificationTimeoutError()
        category, confidence = self._answers[text]
        return Classification(
            category=category,
            confidence=Decimal(confidence),
            urgency_score=0.5,
            question_version=question_version,
            usage=self._usage.get(text),
        )


class _AlternatingClassifier:
    """呼ぶたびに、正しい答えと違う答えを交互に返す分類器。repeat のばらつきを作る。"""

    def __init__(self) -> None:
        self._count = 0

    async def classify_capture(self, text: str, *, question_version: str) -> Classification:
        self._count += 1
        category = "shopping" if self._count % 2 == 1 else "note"
        return Classification(
            category=category,
            confidence=Decimal("0.9"),
            urgency_score=0.5,
            question_version=question_version,
        )


class _ConcurrencyProbe:
    """同時に処理している呼び出しの数を数える分類器。"""

    def __init__(self) -> None:
        self.active = 0
        self.max_active = 0

    async def classify_capture(self, text: str, *, question_version: str) -> Classification:
        self.active += 1
        self.max_active = max(self.max_active, self.active)
        await asyncio.sleep(0)
        self.active -= 1
        return Classification(
            category="chat",
            confidence=Decimal("0.9"),
            urgency_score=0.5,
            question_version=question_version,
        )


class _RaisingClassifier:
    def __init__(self, error: BaseException) -> None:
        self._error = error

    async def classify_capture(self, text: str, *, question_version: str) -> Classification:
        raise self._error


class _Clock:
    """呼ぶたびに 0.01 秒進む時計。"""

    def __init__(self) -> None:
        self._now = 0.0

    def __call__(self) -> float:
        self._now += 0.01
        return self._now


def _case(
    case_id: str,
    raw_text: str,
    expected: str,
    *,
    should_clarify: bool = False,
    tags: tuple[str, ...] = ("basic",),
) -> ClassificationCase:
    return ClassificationCase(
        case_id=case_id,
        raw_text=raw_text,
        expected_category=expected,
        should_clarify=should_clarify,
        tags=tags,
    )


_CASES = (
    _case("cls-001", "牛乳", "shopping"),
    _case("cls-002", "メモ", "note"),
    _case("cls-003", "多分", "chat", should_clarify=True, tags=("ambiguous",)),
    _case("cls-004", _TIMEOUT, "reminder"),
)

_ANSWERS = {
    "牛乳": ("shopping", "0.9"),
    "メモ": ("chat", "0.9"),
    "多分": ("chat", "0.5"),
}


async def _run_four_cases() -> ClassificationRunResult:
    return await run_classification(_CASES, _StubClassifier(_ANSWERS), clock=_Clock())


async def test_run_classification_scores_routes_and_failures() -> None:
    result = await _run_four_cases()
    metrics = result.metrics

    # 失敗は不正解に数えるので、4 件中 2 件
    assert metrics["accuracy"] == 0.5
    assert metrics["failures"] == 1
    assert metrics["disputed"] == 0
    # clarify は、失敗を除いた 3 件で計算する
    assert metrics["clarify"] == {"precision": 1.0, "recall": 1.0, "f1": 1.0, "support": 1}
    assert "accuracy_mean" not in metrics


async def test_run_classification_keeps_one_prediction_per_case_in_order() -> None:
    result = await _run_four_cases()
    predictions = result.predictions

    assert [p.case_id for p in predictions] == ["cls-001", "cls-002", "cls-003", "cls-004"]
    assert [p.repeat for p in predictions] == [1, 1, 1, 1]
    assert (predictions[0].category, predictions[0].route) == ("shopping", "shopping")
    assert (predictions[2].confidence, predictions[2].route) == (0.5, "clarify")

    failed = predictions[3]
    assert (failed.category, failed.error, failed.route, failed.confidence) == (
        "error",
        "timeout",
        None,
        None,
    )
    assert all(p.latency_ms == pytest.approx(10.0) for p in predictions)
    # usage を返さない分類器では、トークン数は不明のまま
    assert all(p.usage is None for p in predictions)
    assert not any(p.invalid_output for p in predictions)


async def test_run_classification_reports_the_detail_tables() -> None:
    metrics = (await _run_four_cases()).metrics

    assert list(metrics["per_label"]) == ["shopping", "reminder", "expense", "note", "chat"]
    assert metrics["per_label"]["shopping"] == {
        "precision": 1.0,
        "recall": 1.0,
        "f1": 1.0,
        "support": 1,
    }
    assert metrics["confusion_matrix"]["note"]["chat"] == 1
    assert metrics["confusion_matrix"]["reminder"]["error"] == 1
    assert metrics["macro_f1"] == pytest.approx((1.0 + 0.0 + 0.0 + 2 / 3) / 4)
    assert metrics["by_tag"] == {
        "ambiguous": {"accuracy": 1.0, "cases": 1},
        "basic": {"accuracy": 1 / 3, "cases": 3},
    }
    assert metrics["latency_p50_ms"] == pytest.approx(10.0)
    assert metrics["latency_p95_ms"] == pytest.approx(10.0)
    assert metrics["usage"] is None
    assert metrics["invalid_outputs"] == 0

    # calibration は失敗を除いた 3 件。0.9 の 2 件と、0.5 の 1 件
    bins = metrics["calibration"]
    assert len(bins) == 10
    assert (bins[9]["count"], bins[9]["accuracy"]) == (2, 0.5)
    assert (bins[5]["count"], bins[5]["accuracy"]) == (1, 1.0)
    assert bins[0] == {"lower": 0.0, "upper": 0.1, "count": 0, "accuracy": None}


async def test_run_classification_normalizes_an_unknown_category() -> None:
    cases = (_case("cls-001", "牛乳", "chat"),)
    classifier = _StubClassifier({"牛乳": ("learning", "0.95")})

    result = await run_classification(cases, classifier, clock=_Clock())

    # 未知の category は、本番と同じく chat、確信度 0 に置き換え、聞き返しに回す
    prediction = result.predictions[0]
    assert (prediction.category, prediction.confidence, prediction.route) == (
        "chat",
        0.0,
        "clarify",
    )
    # 正規化する前の category で、分類器が読めない答えを返したと分かる
    assert prediction.invalid_output is True
    assert result.metrics["invalid_outputs"] == 1


async def test_run_classification_passes_other_errors_through() -> None:
    # 時間切れ以外の例外は、評価の失敗として数えず、そのまま止める
    with pytest.raises(RuntimeError):
        await run_classification(
            _CASES[:1], _RaisingClassifier(RuntimeError("boom")), clock=_Clock()
        )


async def test_disputed_cases_are_left_out_of_the_metrics() -> None:
    cases = (
        _case("cls-001", "牛乳", "shopping"),
        _case("cls-002", "メモ", "note", tags=("mixed", "disputed")),
    )

    result = await run_classification(cases, _StubClassifier(_ANSWERS), clock=_Clock())

    # disputed の cls-002 は外れているが、指標には入らない。予測はレポートに残す
    assert result.metrics["accuracy"] == 1.0
    assert result.metrics["disputed"] == 1
    assert [p.case_id for p in result.predictions] == ["cls-001", "cls-002"]


async def test_disputed_counts_cases_not_repeats() -> None:
    cases = (
        _case("cls-001", "牛乳", "shopping"),
        _case("cls-002", "メモ", "note", tags=("mixed", "disputed")),
    )

    result = await run_classification(cases, _StubClassifier(_ANSWERS), repeats=3, clock=_Clock())

    # disputed は評価データのケースの件数。repeat の回数で重ねて数えない
    assert result.metrics["disputed"] == 1


async def test_repeats_report_mean_and_std() -> None:
    cases = (_case("cls-001", "牛乳", "shopping"),)

    result = await run_classification(cases, _AlternatingClassifier(), repeats=2, clock=_Clock())

    assert [(p.repeat, p.case_id) for p in result.predictions] == [(1, "cls-001"), (2, "cls-001")]
    # 1 回目と 2 回目で正解率が 1.0 と 0.0 に分かれる
    assert result.metrics["accuracy_mean"] == pytest.approx(0.5)
    assert result.metrics["accuracy_std"] == pytest.approx(0.70711, abs=1e-5)
    assert "macro_f1_mean" in result.metrics
    assert "clarify_f1_mean" in result.metrics
    # 表の詳細は、全 repeat を合わせた予測で作る
    assert result.metrics["accuracy"] == 0.5


async def test_run_classification_limits_concurrency() -> None:
    cases = tuple(_case(f"cls-{i:03d}", f"本文{i}", "chat") for i in range(1, 7))
    probe = _ConcurrencyProbe()

    await run_classification(cases, probe, concurrency=2, clock=_Clock())

    assert probe.max_active == 2


async def test_run_classification_records_usage_per_call_and_sums_it() -> None:
    cases = (
        _case("cls-001", "牛乳", "shopping"),
        _case("cls-002", "メモ", "note"),
    )
    classifier = _StubClassifier(
        _ANSWERS,
        usage={
            "牛乳": CallUsage(input_tokens=120, output_tokens=15),
            "メモ": CallUsage(input_tokens=100, output_tokens=10),
        },
    )

    result = await run_classification(cases, classifier, clock=_Clock())

    assert [p.usage for p in result.predictions] == [
        CallUsage(input_tokens=120, output_tokens=15),
        CallUsage(input_tokens=100, output_tokens=10),
    ]
    assert result.metrics["usage"] == {"calls": 2, "input_tokens": 220, "output_tokens": 25}


async def test_run_classification_keeps_unknown_tokens_in_the_total() -> None:
    cases = (
        _case("cls-001", "牛乳", "shopping"),
        _case("cls-002", "メモ", "note"),
    )
    # 手元のモデルのサーバーは、usage を返さないことがある
    classifier = _StubClassifier(
        _ANSWERS,
        usage={
            "牛乳": CallUsage(input_tokens=120, output_tokens=15),
            "メモ": CallUsage(input_tokens=None, output_tokens=None),
        },
    )

    result = await run_classification(cases, classifier, clock=_Clock())

    # usage は返したが中身が不明な呼び出しも、呼び出しとして数える
    unknown = result.predictions[1]
    assert unknown.usage == CallUsage(input_tokens=None, output_tokens=None)
    assert result.metrics["usage"] == {"calls": 2, "input_tokens": None, "output_tokens": None}


async def test_run_classification_counts_the_usage_of_disputed_cases() -> None:
    cases = (
        _case("cls-001", "牛乳", "shopping"),
        _case("cls-002", "メモ", "note", tags=("mixed", "disputed")),
    )
    classifier = _StubClassifier(
        _ANSWERS,
        usage={
            "牛乳": CallUsage(input_tokens=120, output_tokens=15),
            "メモ": CallUsage(input_tokens=100, output_tokens=10),
        },
    )

    result = await run_classification(cases, classifier, clock=_Clock())

    # disputed は正解率から外すが、費用は実際にかかっているので usage には入れる
    assert result.metrics["accuracy"] == 1.0
    assert result.metrics["usage"] == {"calls": 2, "input_tokens": 220, "output_tokens": 25}


async def test_render_classification_markdown_has_every_section() -> None:
    result = await _run_four_cases()
    metadata = RunMetadata(
        suite="classification",
        label="stub",
        started_at=datetime(2026, 12, 1, 9, 0, tzinfo=UTC),
        git_sha="a" * 40,
        git_dirty=False,
        datasets=(),
        implementation="stub",
        model=None,
        base_url_host=None,
        prompt_version=None,
        temperature=None,
        repeats=1,
    )

    markdown = render_classification_markdown(metadata, result.metrics)

    headings = [
        "## Run",
        "## Summary",
        "## Per category",
        "## Confusion matrix",
        "## Clarification",
        "## Calibration",
        "## By tag",
        "## Latency and cost",
    ]
    positions = [markdown.index(heading) for heading in headings]
    assert positions == sorted(positions)


async def test_classification_report_marks_uncommitted_changes_and_hides_credentials() -> None:
    result = await _run_four_cases()
    metadata = RunMetadata(
        suite="classification",
        label="llm",
        started_at=datetime(2026, 12, 1, 9, 0, tzinfo=UTC),
        git_sha="a" * 40,
        git_dirty=True,
        datasets=(),
        implementation="llm",
        model="gpt-test",
        base_url_host=base_url_host("https://user:secret@api.example.com/v1"),
        prompt_version=None,
        temperature=0.0,
        repeats=1,
    )

    markdown = render_classification_markdown(metadata, result.metrics)

    assert "uncommitted changes" in markdown
    assert "api.example.com" in markdown
    assert "secret" not in markdown
    assert "user:" not in markdown


# --- CLI ---


@pytest.fixture
def clear_settings() -> Iterator[None]:
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _write_dataset(path: Path, rows: list[dict[str, object]]) -> Path:
    path.write_text(
        "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows), encoding="utf-8"
    )
    return path


def _two_case_dataset(tmp_path: Path) -> Path:
    return _write_dataset(
        tmp_path / "cases.jsonl",
        [
            {
                "caseId": "cls-001",
                "rawText": "牛乳を買う",
                "expectedCategory": "shopping",
                "shouldClarify": False,
                "tags": ["basic"],
            },
            {
                "caseId": "cls-002",
                "rawText": "評価だけの本文",
                "expectedCategory": "note",
                "shouldClarify": False,
                "tags": ["basic"],
            },
        ],
    )


def _never_called(*_: object, **__: object) -> object:
    raise AssertionError("the classifier must not be built")


def test_main_writes_a_report_with_the_fake_classifier(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"

    code = cli.main(
        [
            "classification",
            "--classifier",
            "fake",
            "--dataset",
            str(dataset),
            "--reports-dir",
            str(reports_dir),
        ]
    )

    assert code == 0
    md_files = list(reports_dir.glob("*.md"))
    json_files = list(reports_dir.glob("*.json"))
    assert len(md_files) == 1
    assert len(json_files) == 1
    assert md_files[0].name.endswith("-classification-fake.md")

    report = json.loads(json_files[0].read_text(encoding="utf-8"))
    assert report["metadata"]["implementation"] == "fake"
    assert report["metadata"]["label"] == "fake"
    assert (
        report["metadata"]["datasets"][0]["sha256"]
        == hashlib.sha256(dataset.read_bytes()).hexdigest()
    )
    assert [case["case_id"] for case in report["cases"]] == ["cls-001", "cls-002"]

    out = capsys.readouterr().out
    assert str(md_files[0]) in out
    assert str(json_files[0]) in out


def test_main_limits_the_cases_with_max_cases(tmp_path: Path) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"

    code = cli.main(
        [
            "classification",
            "--classifier",
            "fake",
            "--dataset",
            str(dataset),
            "--reports-dir",
            str(reports_dir),
            "--max-cases",
            "1",
        ]
    )

    assert code == 0
    report = json.loads(next(reports_dir.glob("*.json")).read_text(encoding="utf-8"))
    assert [case["case_id"] for case in report["cases"]] == ["cls-001"]


def test_main_stops_before_calling_on_a_broken_dataset(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    dataset = tmp_path / "broken.jsonl"
    dataset.write_text('{"caseId": "cls-001",\n', encoding="utf-8")
    reports_dir = tmp_path / "reports"
    monkeypatch.setattr(cli, "_build_classifier", _never_called)

    code = cli.main(
        [
            "classification",
            "--classifier",
            "fake",
            "--dataset",
            str(dataset),
            "--reports-dir",
            str(reports_dir),
        ]
    )

    assert code == 2
    assert "broken.jsonl line 1" in capsys.readouterr().err
    assert list(reports_dir.glob("*")) == []


def test_main_rejects_a_bad_label_before_calling(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setattr(cli, "_build_classifier", _never_called)

    code = cli.main(
        [
            "classification",
            "--classifier",
            "fake",
            "--label",
            "../outside",
            "--dataset",
            str(dataset),
            "--reports-dir",
            str(reports_dir),
        ]
    )

    assert code == 2
    assert list(tmp_path.glob("*.md")) == []
    assert list(reports_dir.glob("*")) == []


@pytest.mark.parametrize(
    ("option", "value"),
    [("--repeats", "0"), ("--concurrency", "0"), ("--max-cases", "0")],
)
def test_main_rejects_a_value_below_one_before_reading_anything(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    option: str,
    value: str,
) -> None:
    # 評価データのパスは存在しない。引数の確認が先なら、評価データを読む前に止まる
    reports_dir = tmp_path / "reports"
    monkeypatch.setattr(cli, "_build_classifier", _never_called)

    code = cli.main(
        [
            "classification",
            "--classifier",
            "fake",
            option,
            value,
            "--dataset",
            str(tmp_path / "missing.jsonl"),
            "--reports-dir",
            str(reports_dir),
        ]
    )

    assert code == 2
    err = capsys.readouterr().err
    assert option in err
    assert "missing.jsonl" not in err
    assert list(reports_dir.glob("*")) == []


def test_main_writes_no_report_when_interrupted(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setattr(
        cli, "_build_classifier", lambda _args: _RaisingClassifier(KeyboardInterrupt())
    )

    code = cli.main(
        [
            "classification",
            "--classifier",
            "fake",
            "--dataset",
            str(dataset),
            "--reports-dir",
            str(reports_dir),
        ]
    )

    assert code == 130
    assert list(reports_dir.glob("*")) == []


def test_main_requires_a_jev_key(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    clear_settings: None,
) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_JEV_API_KEY", "")
    monkeypatch.setattr(JevCaptureClassifier, "classify_capture", _never_called)

    code = cli.main(
        [
            "classification",
            "--classifier",
            "jev",
            "--dataset",
            str(dataset),
            "--reports-dir",
            str(reports_dir),
        ]
    )

    assert code == 2
    assert "MISURA_JEV_API_KEY" in capsys.readouterr().err
    assert list(reports_dir.glob("*")) == []


def test_main_records_the_jev_model_and_question_version(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, clear_settings: None
) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_JEV_API_KEY", "test-key")
    monkeypatch.setattr(
        cli,
        "_build_classifier",
        lambda _args: _StubClassifier(
            {"牛乳を買う": ("shopping", "0.9"), "評価だけの本文": ("note", "0.9")}
        ),
    )

    code = cli.main(
        [
            "classification",
            "--classifier",
            "jev",
            "--dataset",
            str(dataset),
            "--reports-dir",
            str(reports_dir),
        ]
    )

    assert code == 0
    report = json.loads(next(reports_dir.glob("*.json")).read_text(encoding="utf-8"))
    assert report["metadata"]["model"] == JEV_MODEL
    assert report["metadata"]["prompt_version"] == CAPTURE_QUESTION_VERSION
    assert "test-key" not in json.dumps(report)


class _FakeSdkClient:
    """SdkClassificationClient の代わり。作ったときの引数を、クラスの属性に残す。"""

    created: ClassVar[list[dict[str, object]]] = []

    def __init__(self, **kwargs: object) -> None:
        _FakeSdkClient.created.append(kwargs)

    async def complete_json(self, *, text: str) -> object:
        del text
        return SimpleNamespace(
            content='{"category":"shopping","confidence":0.9,"urgency":0.1}',
            input_tokens=None,
            output_tokens=None,
        )


@pytest.fixture
def fake_sdk_client(monkeypatch: pytest.MonkeyPatch) -> type[_FakeSdkClient]:
    _FakeSdkClient.created = []
    monkeypatch.setattr(cli, "SdkClassificationClient", _FakeSdkClient)
    return _FakeSdkClient


def _llm_args(dataset: Path, reports_dir: Path, *extra: str) -> list[str]:
    return [
        "classification",
        "--classifier",
        "llm",
        "--dataset",
        str(dataset),
        "--reports-dir",
        str(reports_dir),
        *extra,
    ]


def test_main_allows_a_local_llm_without_a_key(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    clear_settings: None,
    fake_sdk_client: type[_FakeSdkClient],
) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_OPEN_AI_API_KEY", "")
    monkeypatch.setenv("MISURA_OPEN_AI_BASE_URL", "")

    code = cli.main(
        _llm_args(dataset, reports_dir, "--base-url", "http://localhost:8080/v1", "--model", "qwen")
    )

    assert code == 0
    assert fake_sdk_client.created == [{"base_url": "http://localhost:8080/v1", "model": "qwen"}]
    report = json.loads(next(reports_dir.glob("*.json")).read_text(encoding="utf-8"))
    assert report["metadata"]["implementation"] == "llm"
    assert report["metadata"]["model"] == "qwen"
    assert report["metadata"]["base_url_host"] == "localhost:8080"
    assert report["metadata"]["temperature"] == 0.0
    assert report["metadata"]["prompt_version"] == CAPTURE_LLM_CLASSIFY_PROMPT_VERSION
    # 手元のサーバーはトークン数を返さない。0 ではなく「記録なし」になる
    assert report["metrics"]["usage"] == {"calls": 2, "input_tokens": None, "output_tokens": None}


def test_main_requires_a_key_or_a_base_url_for_llm(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    clear_settings: None,
    fake_sdk_client: type[_FakeSdkClient],
) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_OPEN_AI_API_KEY", "")

    code = cli.main(_llm_args(dataset, reports_dir))

    assert code == 2
    assert "MISURA_OPEN_AI_API_KEY" in capsys.readouterr().err
    assert fake_sdk_client.created == []
    assert list(reports_dir.glob("*")) == []


def test_main_records_the_llm_endpoint_from_the_settings(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    clear_settings: None,
    fake_sdk_client: type[_FakeSdkClient],
) -> None:
    # --base-url を省くと、client は設定の接続先を呼ぶ。レポートにも、その host を残す
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_OPEN_AI_API_KEY", "test-key")
    monkeypatch.setenv("MISURA_OPEN_AI_BASE_URL", "https://user:secret@api.example.com/v1")
    monkeypatch.setenv("MISURA_OPEN_AI_MODEL", "settings-model")

    code = cli.main(_llm_args(dataset, reports_dir))

    assert code == 0
    assert fake_sdk_client.created == [{"base_url": None, "model": None}]
    report_text = next(reports_dir.glob("*.json")).read_text(encoding="utf-8")
    metadata = json.loads(report_text)["metadata"]
    assert metadata["base_url_host"] == "api.example.com"
    assert metadata["model"] == "settings-model"
    assert metadata["temperature"] == 0.0
    assert metadata["prompt_version"] == CAPTURE_LLM_CLASSIFY_PROMPT_VERSION
    assert "secret" not in report_text
    assert "test-key" not in report_text


def test_main_leaves_the_host_empty_when_no_endpoint_is_configured(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    clear_settings: None,
    fake_sdk_client: type[_FakeSdkClient],
) -> None:
    # --base-url も設定の URL も無いときは、SDK の既定の接続先を呼ぶ。host を取り出せない
    # 空の文字列で止まらず、レポートには「なし」と残す
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_OPEN_AI_API_KEY", "test-key")
    monkeypatch.setenv("MISURA_OPEN_AI_BASE_URL", "")
    monkeypatch.setenv("MISURA_OPEN_AI_MODEL", "settings-model")

    code = cli.main(_llm_args(dataset, reports_dir))

    assert code == 0
    report = json.loads(next(reports_dir.glob("*.json")).read_text(encoding="utf-8"))
    assert report["metadata"]["base_url_host"] is None
    assert report["metadata"]["model"] == "settings-model"


def test_main_requires_a_model_with_a_base_url(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    clear_settings: None,
    fake_sdk_client: type[_FakeSdkClient],
) -> None:
    # 設定のモデルは、既定の API の名前。手元のサーバーに送ると、サーバーが拒否するか、
    # レポートに、実際に答えたモデルとは違う名前が残る。設定のモデルがあっても、
    # --base-url には --model を求める。評価データのパスは存在しない。引数だけで分かる
    # 確認なので、評価データを読む前に止まる
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_OPEN_AI_API_KEY", "test-key")
    monkeypatch.setenv("MISURA_OPEN_AI_MODEL", "settings-model")

    code = cli.main(
        _llm_args(tmp_path / "missing.jsonl", reports_dir, "--base-url", "http://localhost:8080/v1")
    )

    assert code == 2
    err = capsys.readouterr().err
    assert "--model" in err
    assert "missing.jsonl" not in err
    assert fake_sdk_client.created == []
    assert list(reports_dir.glob("*")) == []


def test_main_requires_a_model_without_a_base_url(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    clear_settings: None,
    fake_sdk_client: type[_FakeSdkClient],
) -> None:
    # 空のモデル名で呼ぶと、API が 400 で拒否し、最初の 1 件で評価が止まる。呼ぶ前に止める
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_OPEN_AI_API_KEY", "test-key")
    monkeypatch.setenv("MISURA_OPEN_AI_BASE_URL", "")
    monkeypatch.setenv("MISURA_OPEN_AI_MODEL", "")

    code = cli.main(_llm_args(dataset, reports_dir))

    assert code == 2
    err = capsys.readouterr().err
    assert "--model" in err
    assert "MISURA_OPEN_AI_MODEL" in err
    assert fake_sdk_client.created == []
    assert list(reports_dir.glob("*")) == []


def test_main_prefers_the_given_model_over_the_settings(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    clear_settings: None,
    fake_sdk_client: type[_FakeSdkClient],
) -> None:
    dataset = _two_case_dataset(tmp_path)
    reports_dir = tmp_path / "reports"
    monkeypatch.setenv("MISURA_OPEN_AI_API_KEY", "test-key")
    monkeypatch.setenv("MISURA_OPEN_AI_BASE_URL", "")
    monkeypatch.setenv("MISURA_OPEN_AI_MODEL", "settings-model")

    code = cli.main(_llm_args(dataset, reports_dir, "--model", "given-model"))

    assert code == 0
    assert fake_sdk_client.created == [{"base_url": None, "model": "given-model"}]
    report = json.loads(next(reports_dir.glob("*.json")).read_text(encoding="utf-8"))
    assert report["metadata"]["model"] == "given-model"


@pytest.mark.parametrize(
    ("extra", "expected"),
    [
        (("--base-url", "http://localhost:8080/v1", "--model", "qwen"), 1),
        ((), 4),
        (("--base-url", "http://localhost:8080/v1", "--model", "qwen", "--concurrency", "3"), 3),
    ],
    ids=["local_server", "provider", "given"],
)
def test_main_runs_one_call_at_a_time_against_a_local_server_by_default(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    clear_settings: None,
    fake_sdk_client: type[_FakeSdkClient],
    extra: tuple[str, ...],
    expected: int,
) -> None:
    # 手元のサーバーは、並べて呼んでも速くならず、メモリだけを使う
    dataset = _two_case_dataset(tmp_path)
    monkeypatch.setenv("MISURA_OPEN_AI_API_KEY", "test-key")
    monkeypatch.setenv("MISURA_OPEN_AI_MODEL", "settings-model")
    seen: list[int] = []

    async def _recording_run(*args: object, concurrency: int, **kwargs: object) -> object:
        seen.append(concurrency)
        return await run_classification(*args, concurrency=concurrency, **kwargs)  # type: ignore[arg-type]

    monkeypatch.setattr(cli, "run_classification", _recording_run)

    code = cli.main(_llm_args(dataset, tmp_path / "reports", *extra))

    assert code == 0
    assert seen == [expected]
