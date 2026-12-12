import json
import subprocess
from dataclasses import replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest

from misura.ai.usage import LlmUsage
from misura.evals.report import (
    DatasetRef,
    RunMetadata,
    base_url_host,
    dataset_ref,
    git_state,
    report_paths,
    write_report,
)

_STARTED = datetime(2026, 12, 1, 9, 0, tzinfo=UTC)


def _metadata(**overrides: Any) -> RunMetadata:
    metadata = RunMetadata(
        suite="classification",
        label="llm",
        started_at=_STARTED,
        git_sha="a" * 40,
        git_dirty=False,
        datasets=(
            DatasetRef(path="docs/ai/evals/capture-classification-v1.jsonl", sha256="b" * 64),
        ),
        implementation="llm",
        model="gpt-test",
        base_url_host=base_url_host("https://user:secret@api.example.com/v1"),
        prompt_version="capture-llm-classify-v1",
        temperature=0.0,
        repeats=1,
    )
    return replace(metadata, **overrides)


def test_base_url_host_drops_credentials_and_path() -> None:
    assert base_url_host("https://user:secret@api.example.com/v1") == "api.example.com"
    assert base_url_host("http://localhost:8080/v1") == "localhost:8080"
    assert base_url_host(None) is None


def test_base_url_host_rejects_a_url_without_a_scheme() -> None:
    # scheme が無いと host を読めない。None にすると「指定しなかった」と区別できないので止める
    with pytest.raises(ValueError):
        base_url_host("localhost:8080")


def test_dataset_ref_is_relative_to_the_repo_root(tmp_path: Path) -> None:
    inside = tmp_path / "docs" / "ai" / "evals" / "capture-classification-v1.jsonl"
    outside = Path("/elsewhere/cases.jsonl")

    assert dataset_ref(inside, "c" * 64, repo_root=tmp_path) == DatasetRef(
        path="docs/ai/evals/capture-classification-v1.jsonl", sha256="c" * 64
    )
    # リポジトリの外の評価データは、相対パスにできないので、そのままのパスで残す
    assert dataset_ref(outside, "c" * 64, repo_root=tmp_path).path == "/elsewhere/cases.jsonl"


def test_git_state_reports_the_head_and_uncommitted_changes(tmp_path: Path) -> None:
    def git(*args: str) -> None:
        subprocess.run(["git", *args], cwd=tmp_path, check=True, capture_output=True)

    git("init", "-q")
    git(
        "-c",
        "user.name=test",
        "-c",
        "user.email=test@example.com",
        "commit",
        "-q",
        "--allow-empty",
        "-m",
        "init",
    )

    sha, dirty = git_state(tmp_path)
    assert len(sha) == 40
    assert dirty is False

    (tmp_path / "new.txt").write_text("x", encoding="utf-8")
    assert git_state(tmp_path) == (sha, True)


def test_report_paths_do_not_overwrite_an_earlier_run(tmp_path: Path) -> None:
    first_md, first_json = report_paths(
        tmp_path, suite="classification", label="jev", started_at=_STARTED
    )
    assert first_md.name == "2026-12-01-classification-jev.md"
    assert first_json.name == "2026-12-01-classification-jev.json"

    first_md.write_text("x", encoding="utf-8")
    second_md, second_json = report_paths(
        tmp_path, suite="classification", label="jev", started_at=_STARTED
    )
    assert second_md.name == "2026-12-01-classification-jev-2.md"
    assert second_json.name == "2026-12-01-classification-jev-2.json"

    second_json.write_text("x", encoding="utf-8")
    third_md, _ = report_paths(tmp_path, suite="classification", label="jev", started_at=_STARTED)
    # md と json のどちらか片方が残っていても、その番号は使わない
    assert third_md.name == "2026-12-01-classification-jev-3.md"


@pytest.mark.parametrize("label", ["jev/test", "../x", "jev test", "", "Jev"])
def test_report_paths_reject_a_label_that_is_not_a_plain_name(tmp_path: Path, label: str) -> None:
    # label は --label から自由に渡せる。directory を作ったり、reports_dir の外へ書いたりしない
    with pytest.raises(ValueError):
        report_paths(tmp_path, suite="classification", label=label, started_at=_STARTED)


def test_write_report_records_the_run_metadata(tmp_path: Path) -> None:
    metadata = _metadata(git_dirty=True)
    reports_dir = tmp_path / "reports"

    md_path, json_path = write_report(
        metadata=metadata,
        metrics={"accuracy": 0.5},
        cases=[{"case_id": "cls-001", "category": "shopping"}],
        markdown="# report body\n",
        reports_dir=reports_dir,
    )

    report = json.loads(json_path.read_text(encoding="utf-8"))
    assert set(report) == {"metadata", "metrics", "cases"}
    assert report["metadata"]["git_sha"] == "a" * 40
    assert report["metadata"]["git_dirty"] is True
    assert report["metadata"]["datasets"][0]["sha256"] == "b" * 64
    assert report["metadata"]["model"] == "gpt-test"
    assert report["metadata"]["base_url_host"] == "api.example.com"
    assert report["metadata"]["started_at"] == "2026-12-01T09:00:00+00:00"
    assert report["metrics"] == {"accuracy": 0.5}
    assert report["cases"] == [{"case_id": "cls-001", "category": "shopping"}]

    # Markdown は受け取った本文をそのまま書く
    assert md_path.read_text(encoding="utf-8") == "# report body\n"
    json_text = json_path.read_text(encoding="utf-8")
    assert "secret" not in json_text
    assert "user:" not in json_text


def test_write_report_keeps_japanese_readable(tmp_path: Path) -> None:
    metadata = _metadata()

    _, json_path = write_report(
        metadata=metadata,
        metrics={},
        cases=[{"case_id": "cls-001", "raw_text": "牛乳を買う"}],
        markdown="",
        reports_dir=tmp_path,
    )

    assert "牛乳を買う" in json_path.read_text(encoding="utf-8")


def test_llm_usage_keeps_unknown_tokens_unknown() -> None:
    usage = LlmUsage()
    usage.add(input_tokens=10, output_tokens=5)
    usage.add(input_tokens=None, output_tokens=7)

    assert (usage.calls, usage.input_tokens, usage.output_tokens) == (2, None, 12)

    usage.add(input_tokens=3, output_tokens=1)
    # 一度「不明」になったら、後で数字が来ても 0 からの合計には戻さない
    assert (usage.calls, usage.input_tokens, usage.output_tokens) == (3, None, 13)
