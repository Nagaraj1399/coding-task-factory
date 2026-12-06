from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

from adapters import get_adapter
from groq_client import GroqError
from ictf_config import PipelineConfig
import reference_solver
import scaffolder
import task_ideator
from task_ideator import TaskScopeError
import validator


class VariationExhaustedError(Exception):
    """Raised when ideation repeatedly emits duplicate varies_axis values or out-of-scope tasks."""


class DockerUnavailableError(Exception):
    """Raised when Docker CLI is missing or the Docker daemon is unreachable."""


@dataclass
class TaskOutcome:
    feature_id: str
    varies_axis: str
    verified: bool
    attempts_used: int
    task_dir: str
    model: str = ""


@dataclass
class BatchResult:
    tasks: list[TaskOutcome]
    stopped_reason: str | None = None


def load_existing_outcomes(out_dir: str | Path) -> list[TaskOutcome]:
    """Tasks already in an output folder: from tasks.jsonl, plus task folders it does not list."""
    root = Path(out_dir)
    outcomes: dict[str, TaskOutcome] = {}
    jsonl = root / "tasks.jsonl"
    if jsonl.is_file():
        for line in jsonl.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            rec = json.loads(line)
            outcomes[rec["feature_id"]] = TaskOutcome(
                feature_id=rec["feature_id"],
                varies_axis=rec.get("varies_axis", ""),
                verified=bool(rec.get("verified")),
                attempts_used=int(rec.get("attempts_used", 0)),
                task_dir=rec.get("task_dir", str(root / rec["feature_id"])),
                model=rec.get("model", ""),
            )
    if root.is_dir():
        for toml_path in sorted(root.glob("*/task.toml")):
            feature_id = toml_path.parent.name
            if feature_id in outcomes:
                continue
            axis_match = re.search(r'^variation_axis\s*=\s*"([^"]*)"', toml_path.read_text(encoding="utf-8"), re.MULTILINE)
            print(
                f"Note: {feature_id} has no tasks.jsonl record; listing it as unverified.",
                file=sys.stderr,
            )
            outcomes[feature_id] = TaskOutcome(
                feature_id=feature_id,
                varies_axis=axis_match.group(1) if axis_match else "",
                verified=False,
                attempts_used=0,
                task_dir=str(toml_path.parent),
            )
    return list(outcomes.values())


def _normalize_axis(axis: str) -> str:
    return " ".join(axis.strip().lower().split())


def is_docker_available() -> bool:
    try:
        proc = subprocess.run(
            ["docker", "info"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        return proc.returncode == 0
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return False


def ensure_docker_available() -> None:
    try:
        proc = subprocess.run(
            ["docker", "info"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
    except FileNotFoundError as exc:
        raise DockerUnavailableError(
            "Docker CLI not found. Install Docker Desktop/Engine and ensure 'docker' is on PATH."
        ) from exc
    except subprocess.TimeoutExpired as exc:
        raise DockerUnavailableError(
            "Timed out waiting for Docker daemon. Start the Docker daemon and retry."
        ) from exc

    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip()
        raise DockerUnavailableError(
            f"Docker daemon is unavailable ({detail or f'exit {proc.returncode}'}). Start Docker and retry."
        )


def _scaffold_atomic(
    spec: dict,
    commit_sha: str,
    base_repo_dir: str,
    out_root: Path,
    reference_files: dict[str, str],
    feature_test_code: str,
    config: PipelineConfig,
    repo_name: str | None = None,
    fail_to_pass: list[str] | None = None,
    pass_to_pass: list[str] | None = None,
) -> Path:
    feature_id = spec["feature_id"]
    target = out_root / feature_id
    with tempfile.TemporaryDirectory(prefix=f".staging_{feature_id}_", dir=out_root) as stage_dir:
        staged_task = scaffolder.scaffold_task(
            spec=spec,
            commit_sha=commit_sha,
            base_repo_dir=base_repo_dir,
            out_dir=Path(stage_dir),
            reference_files=reference_files,
            feature_test_code=feature_test_code,
            human_corrections=None,
            repo_name=repo_name,
            repo_url=config.repo_url,
            license_name=config.license,
            language=config.language,
            test_command=config.test_command,
            test_dir=config.test_dir,
            fail_to_pass=fail_to_pass,
            pass_to_pass=pass_to_pass,
        )
        staged_path = Path(staged_task)
        if staged_path.exists():
            if target.exists():
                shutil.rmtree(target)
            shutil.move(str(staged_path), str(target))
    return target


def _progress(message: str) -> None:
    print(message, file=sys.stderr, flush=True)


def run_batch(config: PipelineConfig, seed_axes: list[str] | None = None) -> BatchResult:
    if ensure_docker_available() is False:
        raise DockerUnavailableError("Docker daemon is unavailable. Start Docker and retry.")

    adapter = get_adapter(config.adapter)
    summary = adapter.summarize(config.repo_root)

    out_root = Path(config.out_dir)
    out_root.mkdir(parents=True, exist_ok=True)

    # Variation is enforced between the tasks of this batch. The repository's own test
    # names are not variation axes, and listing all of them overflows the model prompt.
    used_axes: list[str] = [ax for ax in (seed_axes or []) if ax]
    seen_normalized: set[str] = {_normalize_axis(ax) for ax in used_axes}
    repo_name = getattr(summary, "repo_name", "") or None
    outcomes: list[TaskOutcome] = []

    for task_no in range(1, config.task_count + 1):
        try:
            spec = None
            last_axis = ""
            last_scope_err: str | None = None
            for _attempt in range(config.max_ideation_retries):
                _progress(f"[task {task_no}/{config.task_count}] asking the model for a feature idea...")
                try:
                    candidate = task_ideator.propose_task(summary, used_axes)
                except TaskScopeError as exc:
                    last_scope_err = str(exc)
                    _progress(f"[task {task_no}/{config.task_count}] idea rejected (scope): {exc}")
                    continue
                axis = str(candidate.get("varies_axis", ""))
                norm = _normalize_axis(axis)
                last_axis = axis
                if norm and norm not in seen_normalized:
                    spec = candidate
                    seen_normalized.add(norm)
                    used_axes.append(axis)
                    _progress(f"[task {task_no}/{config.task_count}] accepted: {candidate.get('title', axis)} ({axis})")
                    break
                _progress(f"[task {task_no}/{config.task_count}] idea rejected: axis '{axis}' repeats an earlier task")

            if spec is None:
                if last_scope_err and not last_axis:
                    raise VariationExhaustedError(
                        f"Ideation exhausted {config.max_ideation_retries} retries due to scope violations: {last_scope_err}"
                    )
                raise VariationExhaustedError(
                    f"Ideation exhausted {config.max_ideation_retries} retries with repeated axis '{last_axis}'."
                )

            ref_attempt = reference_solver.generate_reference(
                spec=spec,
                repo_summary=summary,
                model=config.model,
            )

            task_dir = _scaffold_atomic(
                spec=spec,
                commit_sha=config.base_commit,
                base_repo_dir=config.repo_root,
                out_root=out_root,
                reference_files=ref_attempt.files,
                feature_test_code=ref_attempt.feature_test_code,
                config=config,
                repo_name=repo_name,
                fail_to_pass=ref_attempt.fail_to_pass,
                pass_to_pass=ref_attempt.pass_to_pass,
            )

            lint_result = validator.run_harbor_lint(task_dir)
            task_verified = bool(ref_attempt.verified) and (
                not lint_result["available"] or bool(lint_result["passed"])
            )

            outcomes.append(
                TaskOutcome(
                    feature_id=spec["feature_id"],
                    varies_axis=spec["varies_axis"],
                    verified=task_verified,
                    attempts_used=ref_attempt.attempts_used,
                    task_dir=str(task_dir),
                    model=str(config.model or ""),
                )
            )

        except GroqError as exc:
            _progress(f"[task {task_no}/{config.task_count}] stopped: model error ({str(exc)[:160]})")
            return BatchResult(tasks=outcomes, stopped_reason=str(exc))

    return BatchResult(tasks=outcomes)
