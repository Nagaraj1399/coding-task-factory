from __future__ import annotations

import json
from pathlib import Path
import pytest

from adapters.click_adapter import CLICK_BASE_COMMIT, CLICK_COVERED_FEATURE_AREAS
import groq_client
from repo_analyzer import RepoSummary
import task_ideator
from task_ideator import TaskScopeError, validate_task_scope

FIXTURES_DIR = Path(__file__).parent / "fixtures" / "groq"


def test_propose_task_returns_parsed_spec_dict(monkeypatch):
    fixture = json.loads((FIXTURES_DIR / "task_ideation_happy_path.json").read_text(encoding="utf-8"))
    monkeypatch.setattr(
        groq_client,
        "call_chat",
        lambda messages, model="", response_format_json=True: fixture["choices"][0]["message"]["content"],
    )
    summary = RepoSummary(
        repo_root="click",
        package_dir="src/click",
        test_dir="tests",
        commit_sha=CLICK_BASE_COMMIT,
        repo_name="pallets/click",
    )
    spec = task_ideator.propose_task(summary, ["basic-crud"])

    required = [
        "feature_id",
        "title",
        "varies_axis",
        "requirements",
        "acceptance_criteria",
        "feature_test_ideas",
        "regression_risk_notes",
    ]
    for key in required:
        assert key in spec
    assert isinstance(spec["requirements"], list) and len(spec["requirements"]) > 0
    assert all(isinstance(r, str) for r in spec["requirements"])
    assert isinstance(spec["regression_risk_notes"], str)


def test_propose_task_includes_used_axes_and_scope_rules_in_prompt(monkeypatch):
    fixture = json.loads((FIXTURES_DIR / "task_ideation_happy_path.json").read_text(encoding="utf-8"))
    captured = {}

    def fake_call_chat(messages, model="", response_format_json=True):
        captured["messages"] = messages
        return fixture["choices"][0]["message"]["content"]

    monkeypatch.setattr(groq_client, "call_chat", fake_call_chat)
    summary = RepoSummary(
        repo_root="click",
        package_dir="src/click",
        test_dir="tests",
        commit_sha=CLICK_BASE_COMMIT,
        repo_name="pallets/click",
        covered_feature_areas=list(CLICK_COVERED_FEATURE_AREAS),
    )
    used = ["axis-alpha-crud", "axis-beta-sorting"]
    task_ideator.propose_task(summary, used)

    user_content = "\n".join(m["content"] for m in captured["messages"] if m["role"] == "user")
    for ax in used:
        assert ax in user_content
    assert "NO bug fixes" in user_content
    assert "NO security exploits" in user_content
    assert "NO network calls" in user_content
    assert "progress bars" in user_content


def test_propose_task_propagates_groq_error(monkeypatch):
    def failing_call(*args, **kwargs):
        raise groq_client.GroqError("HTTP 503 service unavailable")

    monkeypatch.setattr(groq_client, "call_chat", failing_call)
    summary = RepoSummary(repo_root="click", package_dir="src/click", test_dir="tests", commit_sha=CLICK_BASE_COMMIT)
    with pytest.raises(groq_client.GroqError, match="503"):
        task_ideator.propose_task(summary, [])


def test_validate_task_scope_rejects_bug_fixes():
    spec = {
        "feature_id": "fix_option_crash",
        "title": "Fix a bug in option parsing",
        "varies_axis": "bugfix",
        "requirements": ["Patch crash when option is None"],
    }
    with pytest.raises(TaskScopeError, match="bug fix"):
        validate_task_scope(spec)


def test_validate_task_scope_rejects_security_exploits():
    spec = {
        "feature_id": "cmd_injection_poc",
        "title": "Command injection payload runner",
        "varies_axis": "security",
        "requirements": ["Demonstrate command injection exploit in shell completion"],
    }
    with pytest.raises(TaskScopeError, match="security exploits"):
        validate_task_scope(spec)


def test_validate_task_scope_rejects_network_or_credentials():
    spec = {
        "feature_id": "remote_help_sync",
        "title": "Fetch help text from remote API",
        "varies_axis": "remote-sync",
        "requirements": ["Call https://example.com/help with api_key header in tests"],
    }
    with pytest.raises(TaskScopeError, match="network or credential"):
        validate_task_scope(spec)


def test_validate_task_scope_rejects_already_covered_upstream_click_feature():
    summary = RepoSummary(
        repo_root="click",
        package_dir="src/click",
        test_dir="tests",
        commit_sha=CLICK_BASE_COMMIT,
        repo_name="pallets/click",
        covered_feature_areas=list(CLICK_COVERED_FEATURE_AREAS),
    )
    spec = {
        "feature_id": "add_progress_bars",
        "title": "Add progress bars to terminal output",
        "varies_axis": "progress-bars",
        "requirements": ["Provide a terminal progress bar context manager"],
    }
    with pytest.raises(TaskScopeError, match="already exists upstream"):
        validate_task_scope(spec, summary=summary)
