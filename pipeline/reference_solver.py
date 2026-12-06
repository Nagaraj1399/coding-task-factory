from __future__ import annotations

import sys

from dataclasses import dataclass, field
import json
from pathlib import Path
import tempfile

import groq_client
from groq_client import call_chat
from ictf_config import (
    DEFAULT_BASE_COMMIT,
    DEFAULT_LANGUAGE,
    DEFAULT_LICENSE,
    DEFAULT_REPO_URL,
    DEFAULT_TEST_COMMAND,
)
import code_context
import scaffolder
import validator


@dataclass
class ReferenceAttempt:
    files: dict[str, str]
    feature_test_code: str
    attempts_used: int
    verified: bool
    last_failure_output: str | None
    pass_to_pass: list[str] = field(default_factory=list)
    fail_to_pass: list[str] = field(default_factory=list)


def _progress(message: str) -> None:
    print(message, file=sys.stderr, flush=True)


MAX_FAILURE_CHARS = 4000
DEFAULT_SOLVER_CONTEXT_CHARS = 20000
INIT_FILE_MAX_CHARS = 8000


def _truncate_failure(output: str, limit: int = MAX_FAILURE_CHARS) -> str:
    """Keep failure feedback small: the failing-test lines plus the tail of the log."""
    if len(output) <= limit:
        return output
    key_lines = [
        line for line in output.splitlines()
        if line.startswith(("These feature tests FAIL", "FAILED", "ERROR", "E ")) or "Error" in line or "assert" in line
    ][:40]
    head = "\n".join(key_lines)[: limit // 2]
    tail = output[-(limit - len(head) - 40):]
    return f"{head}\n... (log truncated) ...\n{tail}"


def _repo_modules(repo_summary) -> dict[str, str]:
    modules = getattr(repo_summary, "modules", None)
    return dict(modules) if isinstance(modules, dict) else {}


# Groq's free tier allows 8,000 tokens per minute, so prompts for it are kept well below that.
GROQ_CONTEXT_CHARS = 7000
GROQ_FAILURE_CHARS = 1200
GROQ_MAX_PROMPT_CHARS = 20000  # ~5,000 tokens, leaving room for the reply


def _provider_limits() -> tuple[int, int, int | None]:
    """(context chars, failure-feedback chars, max prompt chars) for the active provider."""
    try:
        provider = groq_client.resolve_provider()
    except groq_client.GroqError:
        provider = "gemini"
    if provider == "groq":
        return GROQ_CONTEXT_CHARS, GROQ_FAILURE_CHARS, GROQ_MAX_PROMPT_CHARS
    return DEFAULT_SOLVER_CONTEXT_CHARS, MAX_FAILURE_CHARS, None


def _build_prompt(
    spec: dict,
    repo_summary,
    previous_failure_output: str | None = None,
    context_chars: int | None = None,
) -> str:
    default_context, failure_chars, max_prompt = _provider_limits()
    budget = context_chars if context_chars is not None else default_context
    prompt = _assemble_prompt(spec, repo_summary, previous_failure_output, budget, failure_chars)
    # Shrink the code context until the prompt fits a small-limit provider.
    while max_prompt is not None and len(prompt) > max_prompt and budget > 2000:
        budget = int(budget * 0.7)
        prompt = _assemble_prompt(spec, repo_summary, previous_failure_output, budget, failure_chars)
    return prompt


def _assemble_prompt(
    spec: dict,
    repo_summary,
    previous_failure_output: str | None,
    context_chars: int,
    failure_chars: int,
) -> str:
    modules = _repo_modules(repo_summary)
    if modules:
        package_dir = getattr(repo_summary, "package_dir", "") or ""
        init_path = f"{package_dir}/__init__.py" if package_dir else ""
        always = (init_path,) if init_path and len(modules.get(init_path, "")) <= INIT_FILE_MAX_CHARS else ()
        context, touched = code_context.build_context(
            spec, modules, budget_chars=context_chars, always_include=always,
            extra_text=previous_failure_output or "",
        )
        context_block = context or "(No matching symbols found; inspect the package layout below.)"
        layout = ", ".join(sorted(modules)[:40])
    else:
        context_block, touched, layout = str(repo_summary)[:context_chars], [], ""

    package = getattr(repo_summary, "package_dir", "") or "the package"
    test_dir = getattr(repo_summary, "test_dir", "tests") or "tests"
    feature_id = spec.get("feature_id", "")
    sections = [
        f"Feature ID: {feature_id}",
        f"Title: {spec.get('title', '')}",
        f"Variation Axis: {spec.get('varies_axis', '')}",
        f"Context: {spec.get('context', '')}",
        "Requirements:",
        *(f"- {req}" for req in spec.get("requirements", [])),
        "Acceptance Criteria:",
        *(f"- {ac}" for ac in spec.get("acceptance_criteria", [])),
        "Public API the tests will use:",
        *(f"- {sig}" for sig in spec.get("public_api_signatures", [])),
        "",
        "Constraints:",
        "- Implement the feature as a minimal, focused change. Do not reformat or rewrite unrelated code.",
        "- Tests MUST run completely offline with zero network calls and zero external credentials.",
        "- Do not break any existing regression test in the repository. Existing tests compare some output "
        "exactly (for example to_info_dict() dictionaries, help text and error messages): leave that output "
        "unchanged when the new feature is not used, e.g. add a new key to to_info_dict() only when its value "
        "is set.",
        "- Every feature test you write must pass with your implementation; check names, messages and exit "
        "codes against your own code. Give commands explicit names in tests (e.g. @cli.command(\"new-cmd\")) "
        "instead of relying on names derived from function names, which may drop suffixes such as _cmd.",
        "- If your code raises an exception class, make sure that name is imported in that module.",
        f"- Write 3 to 6 pytest functions for the feature in a single file that will be saved as "
        f"{test_dir}/test_feature_{feature_id}.py. Import from the package's public API and use "
        "click.testing.CliRunner for command behaviour. Cover the normal case, edge cases and invalid input.",
        "",
        f"Relevant code from {package} (only the parts this feature touches; omitted bodies are marked):",
        context_block,
    ]
    if layout:
        sections += ["", f"Package files: {layout}"]
    sections += [
        "",
        "Respond with strict JSON only, no prose, in exactly this shape:",
        '{"edits": [{"path": "src/pkg/module.py", "search": "<exact existing lines>", "replace": "<new lines>"}, '
        '{"path": "src/pkg/other.py", "append": "<new top-level code added at the end of the file>"}], '
        '"new_files": {}, "feature_test_code": "<complete pytest file content>"}',
        "Rules for edits: 'search' must be copied exactly from the code shown above (same indentation) and must "
        "match exactly one place in that file; keep each search short (a few lines) but unique; use several "
        "edits for several places. Only use 'search' on code that is shown above. To add a new class or function "
        "to a file whose code is not shown, use an 'append' edit instead. Use new_files only for brand-new modules.",
    ]
    if touched:
        sections.append(f"Files you are most likely to edit: {', '.join(touched)}")
    if previous_failure_output:
        sections.extend([
            "",
            "Your previous attempt failed with this output:",
            _truncate_failure(previous_failure_output, limit=failure_chars),
            "Fix the edits and/or the feature tests so the feature tests fail on the untouched repository "
            "and pass after your edits, with all existing tests still passing.",
        ])
    return "\n".join(sections)


def _call_llm_for_reference(prompt: str, model: str | None = None) -> dict:
    raw = call_chat(
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a senior Python engineer writing minimal reference implementations "
                    "and offline pytest feature tests for Harbor 0.25 coding benchmark tasks. "
                    "You reply with strict JSON only."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        model=model,
        response_format_json=True,
    )
    payload = json.loads(raw)
    has_edits = isinstance(payload.get("edits"), list)
    has_files = isinstance(payload.get("files"), dict)
    if not (has_edits or has_files) or not isinstance(payload.get("feature_test_code"), str):
        raise ValueError("Model response must contain an 'edits' list (or 'files' dict) and a 'feature_test_code' string.")
    return payload


def _candidate_files(candidate: dict, repo_summary) -> dict[str, str]:
    """Turn a model reply into full new file contents for the scaffolder."""
    if isinstance(candidate.get("edits"), list):
        modules = _repo_modules(repo_summary)
        return code_context.apply_edits(modules, candidate["edits"], candidate.get("new_files") or {})
    return dict(candidate.get("files") or {})


def generate_reference(
    spec: dict,
    repo_summary,
    max_attempts: int = 3,
    model: str | None = None,
) -> ReferenceAttempt:
    previous_failure: str | None = None
    last_files: dict[str, str] = {}
    last_test_code = ""
    last_pass_to_pass: list[str] = []
    last_fail_to_pass: list[str] = []

    commit_sha = getattr(repo_summary, "commit_sha", DEFAULT_BASE_COMMIT)
    repo_root = getattr(repo_summary, "repo_root", ".")
    repo_name = getattr(repo_summary, "repo_name", None) or None
    repo_url = getattr(repo_summary, "repo_url", "") or DEFAULT_REPO_URL
    test_dir = getattr(repo_summary, "test_dir", "tests")

    for attempt in range(1, max_attempts + 1):
        prompt = _build_prompt(spec, repo_summary, previous_failure_output=previous_failure)
        _progress(f"  solver attempt {attempt}/{max_attempts}: asking the model for a reference solution...")
        try:
            candidate = _call_llm_for_reference(prompt, model=model)
            last_files = _candidate_files(candidate, repo_summary)
        except (code_context.EditError, ValueError) as exc:
            previous_failure = f"Your reply could not be applied: {exc}"
            _progress(f"  solver attempt {attempt}/{max_attempts}: reply could not be applied, retrying ({str(exc)[:120]})")
            continue
        last_test_code = str(candidate["feature_test_code"])

        with tempfile.TemporaryDirectory(prefix="ictf_trial_") as tmpdir:
            task_dir = scaffolder.scaffold_task(
                spec=spec,
                commit_sha=commit_sha,
                base_repo_dir=repo_root,
                out_dir=Path(tmpdir),
                reference_files=last_files,
                feature_test_code=last_test_code,
                human_corrections=None,
                repo_name=repo_name,
                repo_url=repo_url,
                license_name=DEFAULT_LICENSE,
                language=DEFAULT_LANGUAGE,
                test_command=DEFAULT_TEST_COMMAND,
                test_dir=test_dir,
            )
            _progress(f"  solver attempt {attempt}/{max_attempts}: validating in Docker (baseline and oracle trials)...")
            report = validator.validate_task(Path(task_dir))

        last_pass_to_pass = list(report.get("pass_to_pass", []))
        last_fail_to_pass = list(report.get("fail_to_pass", []))

        verdict = report.get("verdict", {})
        is_verified = bool(verdict.get("verified", verdict.get("task_is_solvable")))
        _progress(f"  solver attempt {attempt}/{max_attempts}: {'verified' if is_verified else 'failed validation'}")
        if is_verified:
            return ReferenceAttempt(
                files=last_files,
                feature_test_code=last_test_code,
                attempts_used=attempt,
                verified=True,
                last_failure_output=None,
                pass_to_pass=last_pass_to_pass,
                fail_to_pass=last_fail_to_pass,
            )

        oracle_output = report.get("oracle_trial", {}).get("full_output", "")
        baseline_output = report.get("baseline_trial", {}).get("full_output", "")
        previous_failure = oracle_output or baseline_output or "Oracle trial failed without diagnostic output."
        failing = report.get("reference_failing_feature_tests") or []
        if failing:
            previous_failure = (
                "These feature tests FAIL with your reference solution, so the task is rejected. "
                "Fix the implementation (or a wrong test) so every feature test passes: "
                + ", ".join(failing)
                + "\n\n"
                + previous_failure
            )

    return ReferenceAttempt(
        files=last_files,
        feature_test_code=last_test_code,
        attempts_used=max_attempts,
        verified=False,
        last_failure_output=previous_failure,
        pass_to_pass=last_pass_to_pass,
        fail_to_pass=last_fail_to_pass,
    )
