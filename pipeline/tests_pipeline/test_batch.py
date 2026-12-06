from __future__ import annotations

from pathlib import Path
import pytest

import batch
from ictf_config import PipelineConfig
import reference_solver
import scaffolder
import task_ideator
import validator


def test_run_batch_retries_ideation_on_duplicate_axis(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(validator, "run_harbor_lint", lambda task_dir: {"available": False, "passed": True})
    proposals = iter([
        {"feature_id": "f1", "varies_axis": "foo"},
        {"feature_id": "f2_dup", "varies_axis": "FOO"},
        {"feature_id": "f2", "varies_axis": "bar"},
    ])
    monkeypatch.setattr(task_ideator, "propose_task", lambda summary, used: next(proposals))
    monkeypatch.setattr(
        reference_solver,
        "generate_reference",
        lambda **kwargs: reference_solver.ReferenceAttempt(
            files={}, feature_test_code="", attempts_used=1, verified=True, last_failure_output=None
        ),
    )
    monkeypatch.setattr(
        scaffolder,
        "scaffold_task",
        lambda **kwargs: (kwargs["out_dir"] / kwargs["spec"]["feature_id"]),
    )

    cfg = PipelineConfig(
        repo_root=str(tmp_path),
        adapter="shelfkeeper_demo",
        task_count=2,
        out_dir=str(tmp_path / "out"),
    )
    result = batch.run_batch(cfg)
    assert [t.varies_axis for t in result.tasks] == ["foo", "bar"]


def test_run_batch_raises_variation_exhausted_after_max_retries(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(validator, "run_harbor_lint", lambda task_dir: {"available": False, "passed": True})
    monkeypatch.setattr(
        task_ideator,
        "propose_task",
        lambda summary, used: {"feature_id": "f_dup", "varies_axis": "same-axis"},
    )
    monkeypatch.setattr(
        reference_solver,
        "generate_reference",
        lambda **kwargs: reference_solver.ReferenceAttempt(
            files={}, feature_test_code="", attempts_used=1, verified=True, last_failure_output=None
        ),
    )
    monkeypatch.setattr(
        scaffolder,
        "scaffold_task",
        lambda **kwargs: (kwargs["out_dir"] / kwargs["spec"]["feature_id"]),
    )

    cfg = PipelineConfig(
        repo_root=str(tmp_path),
        adapter="shelfkeeper_demo",
        task_count=2,
        out_dir=str(tmp_path / "out"),
        max_ideation_retries=2,
    )
    with pytest.raises(batch.VariationExhaustedError, match="same-axis"):
        batch.run_batch(cfg)


def test_run_batch_axis_comparison_is_case_and_whitespace_insensitive(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(validator, "run_harbor_lint", lambda task_dir: {"available": False, "passed": True})
    proposals = iter([
        {"feature_id": "f1", "varies_axis": "Filter by Quantity"},
        {"feature_id": "f2_dup", "varies_axis": "filter  by quantity   "},
        {"feature_id": "f2", "varies_axis": "Export JSON"},
    ])
    monkeypatch.setattr(task_ideator, "propose_task", lambda summary, used: next(proposals))
    monkeypatch.setattr(
        reference_solver,
        "generate_reference",
        lambda **kwargs: reference_solver.ReferenceAttempt(
            files={}, feature_test_code="", attempts_used=1, verified=True, last_failure_output=None
        ),
    )
    monkeypatch.setattr(
        scaffolder,
        "scaffold_task",
        lambda **kwargs: (kwargs["out_dir"] / kwargs["spec"]["feature_id"]),
    )

    cfg = PipelineConfig(
        repo_root=str(tmp_path),
        adapter="shelfkeeper_demo",
        task_count=2,
        out_dir=str(tmp_path / "out"),
    )
    result = batch.run_batch(cfg)
    assert [t.varies_axis for t in result.tasks] == ["Filter by Quantity", "Export JSON"]


def test_run_batch_marks_outcome_verified_false_when_solver_gives_up(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(validator, "run_harbor_lint", lambda task_dir: {"available": False, "passed": True})
    monkeypatch.setattr(
        task_ideator,
        "propose_task",
        lambda summary, used: {"feature_id": "feat_unverified", "varies_axis": "unique-axis"},
    )
    monkeypatch.setattr(
        reference_solver,
        "generate_reference",
        lambda **kwargs: reference_solver.ReferenceAttempt(
            files={"shelfkeeper/cli.py": "# incomplete"},
            feature_test_code="def test_x(): assert False",
            attempts_used=3,
            verified=False,
            last_failure_output="AssertionError",
        ),
    )

    scaffold_calls = []

    def fake_scaffold(**kwargs):
        task_path = kwargs["out_dir"] / kwargs["spec"]["feature_id"]
        task_path.mkdir(parents=True, exist_ok=True)
        scaffold_calls.append(task_path)
        return task_path

    monkeypatch.setattr(scaffolder, "scaffold_task", fake_scaffold)

    out_dir = tmp_path / "out"
    cfg = PipelineConfig(
        repo_root=str(tmp_path),
        adapter="shelfkeeper_demo",
        task_count=1,
        out_dir=str(out_dir),
    )
    result = batch.run_batch(cfg)

    assert len(result.tasks) == 1
    assert result.tasks[0].verified is False
    assert (out_dir / "feat_unverified").is_dir()
    assert len(scaffold_calls) == 1


def test_run_batch_result_task_count_matches_config(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(validator, "run_harbor_lint", lambda task_dir: {"available": False, "passed": True})
    idx = {"n": 0}

    def fake_propose(summary, used):
        idx["n"] += 1
        return {"feature_id": f"feat_{idx['n']}", "varies_axis": f"axis-{idx['n']}"}

    monkeypatch.setattr(task_ideator, "propose_task", fake_propose)
    monkeypatch.setattr(
        reference_solver,
        "generate_reference",
        lambda **kwargs: reference_solver.ReferenceAttempt(
            files={}, feature_test_code="", attempts_used=1, verified=True, last_failure_output=None
        ),
    )
    monkeypatch.setattr(
        scaffolder,
        "scaffold_task",
        lambda **kwargs: (kwargs["out_dir"] / kwargs["spec"]["feature_id"]),
    )

    cfg = PipelineConfig(
        repo_root=str(tmp_path),
        adapter="shelfkeeper_demo",
        task_count=3,
        out_dir=str(tmp_path / "out"),
    )
    result = batch.run_batch(cfg)
    assert len(result.tasks) == 3
    assert [t.varies_axis for t in result.tasks] == ["axis-1", "axis-2", "axis-3"]


def test_run_batch_does_not_send_repository_test_names_as_used_axes(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(validator, "run_harbor_lint", lambda task_dir: {"available": False, "passed": True})
    seen_used = []

    def fake_propose(summary, used):
        seen_used.append(list(used))
        return {"feature_id": f"f{len(seen_used)}", "varies_axis": f"axis-{len(seen_used)}"}

    monkeypatch.setattr(task_ideator, "propose_task", fake_propose)
    monkeypatch.setattr(
        reference_solver,
        "generate_reference",
        lambda **kwargs: reference_solver.ReferenceAttempt(
            files={}, feature_test_code="", attempts_used=1, verified=True, last_failure_output=None
        ),
    )
    monkeypatch.setattr(scaffolder, "scaffold_task", lambda **kwargs: (kwargs["out_dir"] / kwargs["spec"]["feature_id"]))
    cfg = PipelineConfig(repo_root="sample_repo", adapter="shelfkeeper_demo", task_count=2, out_dir=str(tmp_path / "out"))
    batch.run_batch(cfg)
    assert seen_used == [[], ["axis-1"]]


def test_batch_returns_partial_result_when_model_fails(tmp_path: Path, monkeypatch):
    from groq_client import GroqError

    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(validator, "run_harbor_lint", lambda task_dir: {"available": False, "passed": True})
    calls = {"n": 0}

    def fake_propose(summary, used):
        calls["n"] += 1
        if calls["n"] == 2:
            raise GroqError("HTTP 429: quota exceeded")
        return {"feature_id": "first", "varies_axis": "axis-one"}

    monkeypatch.setattr(task_ideator, "propose_task", fake_propose)
    monkeypatch.setattr(
        reference_solver,
        "generate_reference",
        lambda **kwargs: reference_solver.ReferenceAttempt(
            files={}, feature_test_code="", attempts_used=1, verified=True, last_failure_output=None
        ),
    )
    monkeypatch.setattr(scaffolder, "scaffold_task", lambda **kwargs: (kwargs["out_dir"] / kwargs["spec"]["feature_id"]))
    cfg = PipelineConfig(repo_root="sample_repo", adapter="shelfkeeper_demo", task_count=3, out_dir=str(tmp_path / "out"))
    result = batch.run_batch(cfg)
    assert [t.feature_id for t in result.tasks] == ["first"]
    assert "quota" in (result.stopped_reason or "")


def test_seed_axes_are_avoided_and_existing_tasks_load(tmp_path: Path, monkeypatch):
    out = tmp_path / "tasks"
    (out / "old_task").mkdir(parents=True)
    (out / "old_task" / "task.toml").write_text('[metadata]\nfeature_id = "old_task"\nvariation_axis = "old-axis"\n')
    existing = batch.load_existing_outcomes(out)
    assert [(t.feature_id, t.varies_axis, t.verified) for t in existing] == [("old_task", "old-axis", False)]

    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(validator, "run_harbor_lint", lambda task_dir: {"available": False, "passed": True})
    proposals = iter([{"feature_id": "dup", "varies_axis": "Old-Axis"}, {"feature_id": "fresh", "varies_axis": "new-axis"}])
    seen = []

    def fake_propose(summary, used):
        seen.append(list(used))
        return next(proposals)

    monkeypatch.setattr(task_ideator, "propose_task", fake_propose)
    monkeypatch.setattr(
        reference_solver,
        "generate_reference",
        lambda **kwargs: reference_solver.ReferenceAttempt(
            files={}, feature_test_code="", attempts_used=1, verified=True, last_failure_output=None
        ),
    )
    monkeypatch.setattr(scaffolder, "scaffold_task", lambda **kwargs: (kwargs["out_dir"] / kwargs["spec"]["feature_id"]))
    cfg = PipelineConfig(repo_root="sample_repo", adapter="shelfkeeper_demo", task_count=1, out_dir=str(out))
    result = batch.run_batch(cfg, seed_axes=["old-axis"])
    assert [t.feature_id for t in result.tasks] == ["fresh"]
    assert seen[0] == ["old-axis"]
