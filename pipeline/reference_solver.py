from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
import tempfile

from groq_client import call_chat
import scaffolder
import validator


@dataclass
class ReferenceAttempt:
    files: dict[str, str]
    feature_test_code: str
    attempts_used: int
    verified: bool
    last_failure_output: str | None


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
                    "and pytest feature tests for Harbor coding benchmark tasks. Output strict JSON only."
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

    for attempt in range(1, max_attempts + 1):
        prompt = _build_prompt(spec, repo_summary, previous_failure_output=previous_failure)
        candidate = _call_llm_for_reference(prompt, model=model)
        last_files = dict(candidate["files"])
        last_test_code = str(candidate["feature_test_code"])

        with tempfile.TemporaryDirectory(prefix="ictf_trial_") as tmpdir:
            task_dir = scaffolder.scaffold_task(
                spec=spec,
                commit_sha=getattr(repo_summary, "commit_sha", "HEAD"),
                base_repo_dir=getattr(repo_summary, "repo_root", "."),
                out_dir=Path(tmpdir),
                reference_files=last_files,
                feature_test_code=last_test_code,
                human_corrections=None,
            )
            report = validator.validate_task(Path(task_dir))

        verdict = report.get("verdict", {})
        if verdict.get("task_is_solvable"):
            return ReferenceAttempt(
                files=last_files,
                feature_test_code=last_test_code,
                attempts_used=attempt,
                verified=True,
                last_failure_output=None,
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
    )
