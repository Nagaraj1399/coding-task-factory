from __future__ import annotations

import json
from pathlib import Path
import pytest

import groq_client
from repo_analyzer import RepoSummary
import task_ideator

FIXTURES_DIR = Path(__file__).parent / "fixtures" / "groq"


def test_propose_task_returns_parsed_spec_dict(monkeypatch):
    fixture = json.loads((FIXTURES_DIR / "task_ideation_happy_path.json").read_text(encoding="utf-8"))
    monkeypatch.setattr(
        groq_client,
        "call_chat",
        lambda messages, model="", response_format_json=True: fixture["choices"][0]["message"]["content"],
    )
    summary = RepoSummary(repo_root="sample_repo", package_dir="shelfkeeper", test_dir="tests", commit_sha="abc")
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


def test_propose_task_includes_used_axes_in_prompt(monkeypatch):
    fixture = json.loads((FIXTURES_DIR / "task_ideation_happy_path.json").read_text(encoding="utf-8"))
    captured = {}

    def fake_call_chat(messages, model="", response_format_json=True):
        captured["messages"] = messages
        return fixture["choices"][0]["message"]["content"]

    monkeypatch.setattr(groq_client, "call_chat", fake_call_chat)
    summary = RepoSummary(repo_root="sample_repo", package_dir="shelfkeeper", test_dir="tests", commit_sha="abc")
    used = ["axis-alpha-crud", "axis-beta-sorting"]
    task_ideator.propose_task(summary, used)

    user_content = "\n".join(m["content"] for m in captured["messages"] if m["role"] == "user")
    for ax in used:
        assert ax in user_content


def test_propose_task_propagates_groq_error(monkeypatch):
    def failing_call(*args, **kwargs):
        raise groq_client.GroqError("HTTP 503 service unavailable")

    monkeypatch.setattr(groq_client, "call_chat", failing_call)
    summary = RepoSummary(repo_root="sample_repo", package_dir="shelfkeeper", test_dir="tests", commit_sha="abc")
    with pytest.raises(groq_client.GroqError, match="503"):
        task_ideator.propose_task(summary, [])
