from __future__ import annotations

import json
from pathlib import Path
import pytest

import batch
from batch import BatchResult, TaskOutcome
import cli


def test_cli_generate_requires_config_or_repo_flag(capsys):
    with pytest.raises(SystemExit) as exc:
        cli.main(["generate"])
    assert exc.value.code != 0
    captured = capsys.readouterr()
    assert "--config" in captured.err or "--repo" in captured.err


def test_cli_generate_accepts_repo_and_count_flags(tmp_path: Path, monkeypatch):
    repo = tmp_path / "repo"
    repo.mkdir()
    called = {}

    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)

    def fake_run_pipeline(config):
        called["config"] = config
        return BatchResult(tasks=[])

    monkeypatch.setattr(cli, "run_pipeline", fake_run_pipeline)
    exit_code = cli.main(["generate", "--repo", str(repo), "--count", "2", "--out", str(tmp_path / "out")])

    assert exit_code == 0
    assert called["config"].repo_root == str(repo)
    assert called["config"].task_count == 2


def test_cli_generate_writes_tasks_jsonl_with_one_line_per_task(tmp_path: Path, monkeypatch):
    repo = tmp_path / "repo"
    repo.mkdir()
    out_dir = tmp_path / "out"
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)

    def fake_run_pipeline(config):
        return BatchResult(
            tasks=[
                TaskOutcome(
                    feature_id="feat_csv_export",
                    varies_axis="export-formats",
                    verified=True,
                    attempts_used=1,
                    task_dir=str(out_dir / "feat_csv_export"),
                ),
                TaskOutcome(
                    feature_id="feat_low_stock",
                    varies_axis="threshold-alerts",
                    verified=False,
                    attempts_used=3,
                    task_dir=str(out_dir / "feat_low_stock"),
                ),
            ]
        )

    monkeypatch.setattr(cli, "run_pipeline", fake_run_pipeline)
    exit_code = cli.main(["generate", "--repo", str(repo), "--out", str(out_dir)])
    assert exit_code == 0

    lines = (out_dir / "tasks.jsonl").read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 2
    first = json.loads(lines[0])
    second = json.loads(lines[1])
    assert first["feature_id"] == "feat_csv_export"
    assert first["verified"] is True
    assert first["status"] == "PASS"
    assert second["feature_id"] == "feat_low_stock"
    assert second["verified"] is False
    assert second["status"] == "UNVERIFIED"


def test_cli_generate_prints_summary_table_with_feature_id_and_verified_status(tmp_path: Path, monkeypatch, capsys):
    repo = tmp_path / "repo"
    repo.mkdir()
    out_dir = tmp_path / "out"
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(
        cli,
        "run_pipeline",
        lambda config: BatchResult(
            tasks=[
                TaskOutcome("feat_pass", "axis-a", True, 1, str(out_dir / "feat_pass")),
                TaskOutcome("feat_fail", "axis-b", False, 3, str(out_dir / "feat_fail")),
            ]
        ),
    )

    exit_code = cli.main(["generate", "--repo", str(repo), "--out", str(out_dir)])
    assert exit_code == 0
    stdout = capsys.readouterr().out
    assert "feat_pass" in stdout and "PASS" in stdout
    assert "feat_fail" in stdout and "UNVERIFIED" in stdout


def test_cli_exits_nonzero_and_names_docker_when_docker_unavailable(tmp_path: Path, monkeypatch, capsys):
    repo = tmp_path / "repo"
    repo.mkdir()
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: False)

    exit_code = cli.main(["generate", "--repo", str(repo), "--out", str(tmp_path / "out")])
    assert exit_code != 0
    err = capsys.readouterr().err
    assert "Docker" in err
    assert "Traceback" not in err


def test_cli_generate_is_idempotent_on_rerun_into_same_out_dir(tmp_path: Path, monkeypatch):
    repo = tmp_path / "repo"
    repo.mkdir()
    out_dir = tmp_path / "out"
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)

    monkeypatch.setattr(
        cli,
        "run_pipeline",
        lambda config: BatchResult(
            tasks=[
                TaskOutcome("feat_one", "axis-1", True, 1, str(out_dir / "feat_one")),
                TaskOutcome("feat_two", "axis-2", True, 2, str(out_dir / "feat_two")),
            ]
        ),
    )

    assert cli.main(["generate", "--repo", str(repo), "--out", str(out_dir)]) == 0
    assert cli.main(["generate", "--repo", str(repo), "--out", str(out_dir)]) == 0

    lines = (out_dir / "tasks.jsonl").read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 2
