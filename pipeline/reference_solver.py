from __future__ import annotations

from dataclasses import dataclass, field
import json
from pathlib import Path
import tempfile

from groq_client import call_chat
from ictf_config import (
    DEFAULT_BASE_COMMIT,
    DEFAULT_LANGUAGE,
    DEFAULT_LICENSE,
    DEFAULT_REPO_URL,
    DEFAULT_TEST_COMMAND,
)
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


def _build_prompt(
    spec: dict,
    repo_summary,
    previous_failure_output: str | None = None,
) -> str:
    sections = [
        f"Feature ID: {spec.get('feature_id', '')}",
        f"Title: {spec.get('title', '')}",
        f"Variation Axis: {spec.get('varies_axis', '')}",
        "Requirements:",
        *(f"- {req}" for req in spec.get("requirements", [])),
        "Acceptance Criteria:",
        *(f"- {ac}" for ac in spec.get("acceptance_criteria", [])),
        "Constraints:",
        "- Tests MUST run completely offline with zero network calls and zero external credentials.",
        "- Do not break existing regression tests in the target repository.",
        "Repository Summary:",
        str(repo_summary),
        (
            "Respond strictly with JSON: "
            '{"files": {"relative/path.py": "<full replacement content>"}, '
            '"feature_test_code": "<pytest file content>"}'
        ),
    ]
    if previous_failure_output:
        sections.extend([
            "",
            "Previous attempt failed validation with output:",
            previous_failure_output,
            "Fix the implementation and/or feature_test_code so all Oracle and Baseline assertions pass.",
        ])
    return "\n".join(sections)


def _call_llm_for_reference(prompt: str, model: str = "openai/gpt-oss-120b") -> dict:
    raw = call_chat(
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a senior Python engineer synthesizing complete reference implementations "
                    "and offline pytest feature tests for Harbor 0.25 coding benchmark tasks. Output strict JSON only."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        model=model,
        response_format_json=True,
    )
    payload = json.loads(raw)
    if not isinstance(payload.get("files"), dict) or not isinstance(payload.get("feature_test_code"), str):
        raise ValueError("LLM response missing required 'files' dict or 'feature_test_code' string.")
    return payload


def generate_reference(
    spec: dict,
    repo_summary,
    max_attempts: int = 3,
    model: str = "openai/gpt-oss-120b",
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
        candidate = _call_llm_for_reference(prompt, model=model)
        last_files = dict(candidate["files"])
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
            report = validator.validate_task(Path(task_dir))

        last_pass_to_pass = list(report.get("pass_to_pass", []))
        last_fail_to_pass = list(report.get("fail_to_pass", []))

        verdict = report.get("verdict", {})
        is_verified = bool(verdict.get("verified", verdict.get("task_is_solvable")))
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

    return ReferenceAttempt(
        files=last_files,
        feature_test_code=last_test_code,
        attempts_used=max_attempts,
        verified=False,
        last_failure_output=previous_failure,
        pass_to_pass=last_pass_to_pass,
        fail_to_pass=last_fail_to_pass,
    )
