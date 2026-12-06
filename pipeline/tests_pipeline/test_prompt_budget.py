from __future__ import annotations

from types import SimpleNamespace

import groq_client
import reference_solver
import scaffolder
import task_ideator
import validator
from repo_analyzer import RepoSummary


def _big_summary() -> RepoSummary:
    ast_lines = [
        f"src/pkg/mod{i}.py: classes=[Big{i}(a, b, c, d, e, f)]; functions=[{', '.join(f'fn_{i}_{j}' for j in range(40))}]"
        for i in range(60)
    ]
    tests = {f"tests/test_mod{i}.py": [f"test_case_{i}_{j}" for j in range(30)] for i in range(80)}
    return RepoSummary(
        repo_root="/repo",
        package_dir="src/pkg",
        test_dir="tests",
        commit_sha="0" * 40,
        used_axes=[name for names in tests.values() for name in names],
        ast_overview=ast_lines,
        existing_tests=tests,
        repo_name="org/pkg",
    )


def test_ideator_prompt_stays_small_and_omits_test_names(monkeypatch):
    captured = {}

    def fake_call_chat(messages, model=None, response_format_json=True, **kw):
        captured["prompt"] = messages[1]["content"]
        return (
            '{"feature_id": "f", "title": "Shiny new thing", "context": "c", "varies_axis": "axis", '
            '"requirements": ["r"], "acceptance_criteria": ["a"], "public_api_signatures": [], '
            '"feature_test_ideas": [], "regression_risk_notes": ""}'
        )

    monkeypatch.setattr(groq_client, "call_chat", fake_call_chat)
    task_ideator.propose_task(_big_summary(), ["first-axis"])
    prompt = captured["prompt"]
    assert len(prompt) < 6000
    assert "test_case_0_0" not in prompt
    assert "- first-axis" in prompt
    assert "more modules omitted" in prompt


def test_solver_prompt_uses_selected_context_not_whole_repo():
    modules = {
        "src/pkg/core.py": "class Engine:\n    def __init__(self):\n        self.on = False\n\n    def start(self):\n        self.on = True\n",
        "src/pkg/huge.py": "def filler():\n" + "    pass\n" * 5000,
    }
    summary = SimpleNamespace(modules=modules, package_dir="src/pkg", test_dir="tests")
    spec = {"feature_id": "f", "title": "Engine restart", "requirements": ["Add Engine.restart that calls Engine.start"]}
    prompt = reference_solver._build_prompt(spec, summary)
    assert "class Engine" in prompt and "self.on = True" in prompt
    assert "pass\n    pass" not in prompt
    assert len(prompt) < 6000


def test_failure_feedback_is_truncated():
    log = "\n".join(f"tests/test_x.py::test_{i} PASSED" for i in range(3000)) + "\nFAILED tests/test_feature.py::test_new - AssertionError"
    out = reference_solver._truncate_failure(log, limit=2000)
    assert len(out) <= 2100
    assert "FAILED tests/test_feature.py::test_new" in out


def test_edit_reply_becomes_full_files_for_scaffolder(monkeypatch):
    modules = {"src/pkg/core.py": "def answer():\n    return 41\n"}
    summary = SimpleNamespace(modules=modules, package_dir="src/pkg", test_dir="tests", repo_root="/repo")
    monkeypatch.setattr(
        reference_solver,
        "_call_llm_for_reference",
        lambda prompt, model=None: {
            "edits": [{"path": "src/pkg/core.py", "search": "    return 41", "replace": "    return 42"}],
            "new_files": {},
            "feature_test_code": "def test_answer(): pass",
        },
    )
    seen = {}

    def fake_scaffold(**kwargs):
        seen["files"] = kwargs["reference_files"]
        return kwargs["out_dir"] / "f"

    monkeypatch.setattr(scaffolder, "scaffold_task", fake_scaffold)
    monkeypatch.setattr(validator, "validate_task", lambda task_dir: {"verdict": {"task_is_solvable": True}})
    result = reference_solver.generate_reference({"feature_id": "f"}, summary, max_attempts=2)
    assert result.verified is True
    assert seen["files"] == {"src/pkg/core.py": "def answer():\n    return 42\n"}


def test_bad_edit_is_fed_back_and_retried(monkeypatch):
    modules = {"src/pkg/core.py": "def answer():\n    return 41\n"}
    summary = SimpleNamespace(modules=modules, package_dir="src/pkg", test_dir="tests", repo_root="/repo")
    prompts = []
    replies = iter([
        {"edits": [{"path": "src/pkg/core.py", "search": "return 99", "replace": "x"}], "feature_test_code": "t"},
        {"edits": [{"path": "src/pkg/core.py", "search": "return 41", "replace": "return 42"}], "feature_test_code": "t"},
    ])

    def fake_llm(prompt, model=None):
        prompts.append(prompt)
        return next(replies)

    monkeypatch.setattr(reference_solver, "_call_llm_for_reference", fake_llm)
    monkeypatch.setattr(scaffolder, "scaffold_task", lambda **kwargs: kwargs["out_dir"] / "f")
    monkeypatch.setattr(validator, "validate_task", lambda task_dir: {"verdict": {"task_is_solvable": True}})
    result = reference_solver.generate_reference({"feature_id": "f"}, summary, max_attempts=3)
    assert result.verified is True and result.attempts_used == 2
    assert "could not be applied" in prompts[1] and "not found" in prompts[1]


def test_solver_prompt_always_shows_package_init_and_explains_append():
    modules = {
        "src/pkg/__init__.py": "from .core import Engine as Engine\n",
        "src/pkg/core.py": "class Engine:\n    def start(self):\n        pass\n",
    }
    summary = SimpleNamespace(modules=modules, package_dir="src/pkg", test_dir="tests")
    prompt = reference_solver._build_prompt({"feature_id": "f", "requirements": ["Add Engine.stop"]}, summary)
    assert "from .core import Engine as Engine" in prompt
    assert '"append"' in prompt


def test_feature_ids_are_normalized_to_snake_case():
    assert task_ideator.normalize_feature_id("core-mutually-exclusive Option Groups!") == "core_mutually_exclusive_option_groups"
    assert task_ideator.normalize_feature_id("") == "feature"


def test_groq_prompts_are_trimmed_to_fit_its_token_limit(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "groq")
    modules = {f"src/pkg/m{i}.py": f"class C{i}:\n" + "".join(f"    def f{j}(self):\n        return {j}\n" for j in range(120)) for i in range(4)}
    summary = SimpleNamespace(modules=modules, package_dir="src/pkg", test_dir="tests")
    spec = {"feature_id": "f", "requirements": [" ".join(f"C{i}.f{j}" for i in range(4) for j in range(0, 120, 3))]}
    failure = "E   AssertionError\n" * 5000
    prompt = reference_solver._build_prompt(spec, summary, previous_failure_output=failure)
    assert len(prompt) <= reference_solver.GROQ_MAX_PROMPT_CHARS
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    assert len(reference_solver._build_prompt(spec, summary, previous_failure_output=failure)) > len(prompt)
