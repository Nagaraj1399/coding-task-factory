from __future__ import annotations

from pathlib import Path
import pytest

import reference_solver
import repo_analyzer
import scaffolder
import task_ideator
import validator


def test_build_solver_prompt_includes_previous_failure_on_retry():
    spec = {
        "feature_id": "feat_audit_log",
        "title": "Add audit log",
        "varies_axis": "observability",
        "requirements": ["Log mutations"],
        "acceptance_criteria": ["Creates log entry"],
    }
    prompt = reference_solver._build_prompt(
        spec,
        repo_summary="RepoSummary(shelfkeeper)",
        previous_failure_output="AttributeError: 'Store' object has no attribute 'audit'",
    )
    assert "feat_audit_log" in prompt
    assert "AttributeError: 'Store' object has no attribute 'audit'" in prompt


def test_generate_reference_stops_after_first_success(monkeypatch):
    spec = {"feature_id": "feat_one", "title": "One", "varies_axis": "axis_1"}
    monkeypatch.setattr(
        reference_solver,
        "_call_llm_for_reference",
        lambda prompt, model="": {
            "files": {"shelfkeeper/cli.py": "# updated"},
            "feature_test_code": "def test_feat(): assert True",
        },
    )
    monkeypatch.setattr(scaffolder, "scaffold_task", lambda **kwargs: kwargs["out_dir"] / "feat_one")
    monkeypatch.setattr(
        validator,
        "validate_task",
        lambda task_dir: {"verdict": {"task_is_solvable": True}},
    )

    attempt = reference_solver.generate_reference(spec, repo_summary=object(), max_attempts=3)
    assert attempt.attempts_used == 1
    assert attempt.verified is True
    assert attempt.last_failure_output is None


def test_generate_reference_gives_up_after_max_attempts(monkeypatch):
    spec = {"feature_id": "feat_two", "title": "Two", "varies_axis": "axis_2"}
    monkeypatch.setattr(
        reference_solver,
        "_call_llm_for_reference",
        lambda prompt, model="": {
            "files": {"shelfkeeper/cli.py": "# broken"},
            "feature_test_code": "def test_feat(): assert False",
        },
    )
    monkeypatch.setattr(scaffolder, "scaffold_task", lambda **kwargs: kwargs["out_dir"] / "feat_two")
    monkeypatch.setattr(
        validator,
        "validate_task",
        lambda task_dir: {
            "verdict": {"task_is_solvable": False},
            "oracle_trial": {"full_output": "AssertionError in test_feat"},
        },
    )

    attempt = reference_solver.generate_reference(spec, repo_summary=object(), max_attempts=3)
    assert attempt.attempts_used == 3
    assert attempt.verified is False
    assert attempt.last_failure_output == "AssertionError in test_feat"


def test_generate_reference_feeds_prior_failure_into_next_prompt(monkeypatch):
    spec = {"feature_id": "feat_heal", "title": "Heal", "varies_axis": "self-healing"}
    captured_prompts = []

    def fake_llm(prompt, model=""):
        captured_prompts.append(prompt)
        return {
            "files": {"shelfkeeper/store.py": "# attempt"},
            "feature_test_code": "def test_low_stock(): assert True",
        }

    attempt_num = {"n": 0}

    def fake_validate(task_dir):
        attempt_num["n"] += 1
        if attempt_num["n"] == 1:
            return {
                "verdict": {"task_is_solvable": False},
                "oracle_trial": {"full_output": "AttributeError: no low_stock"},
            }
        return {"verdict": {"task_is_solvable": True}}

    monkeypatch.setattr(reference_solver, "_call_llm_for_reference", fake_llm)
    monkeypatch.setattr(scaffolder, "scaffold_task", lambda **kwargs: kwargs["out_dir"] / "feat_heal")
    monkeypatch.setattr(validator, "validate_task", fake_validate)

    result = reference_solver.generate_reference(spec, repo_summary=object(), max_attempts=3)
    assert result.verified is True
    assert result.attempts_used == 2
    assert len(captured_prompts) == 2
    assert "AttributeError: no low_stock" in captured_prompts[1]


@pytest.mark.live
def test_generate_reference_live_groq_and_docker():
    summary = repo_analyzer.analyze_repo("sample_repo")
    spec = task_ideator.propose_task(summary, summary.used_axes)
    attempt = reference_solver.generate_reference(spec, summary, max_attempts=3)
    assert attempt.attempts_used >= 1
    assert attempt.verified is True
