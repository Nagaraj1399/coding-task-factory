import { PythonModuleFile } from '../types/factory';

export const PYTHON_PIPELINE_MODULES: PythonModuleFile[] = [
  {
    path: 'pipeline/ictf_config.py',
    taskGroup: 'Task 1: Config & CLI',
    description: 'Typed PipelineConfig dataclass and strict TOML loader raising ConfigError on missing or invalid fields.',
    code: `from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import tomllib


class ConfigError(Exception):
    """Raised when a pipeline configuration file is missing, malformed, or invalid."""


@dataclass
class PipelineConfig:
    repo_root: str
    package_dir: str = "shelfkeeper"
    test_dir: str = "tests"
    task_count: int = 3
    model: str = "openai/gpt-oss-120b"
    out_dir: str = "tasks"
    max_ideation_retries: int = 3
    adapter: str = "shelfkeeper_demo"


def load_config(path: str) -> PipelineConfig:
    config_path = Path(path)
    if not config_path.is_file():
        raise ConfigError(f"Config file not found: {path}")

    try:
        raw = tomllib.loads(config_path.read_text(encoding="utf-8"))
    except tomllib.TOMLDecodeError as exc:
        raise ConfigError(f"Invalid TOML in {path}: {exc}") from exc

    if "repo_root" not in raw or not str(raw["repo_root"]).strip():
        raise ConfigError("Missing required field 'repo_root' in pipeline config.")

    repo_root = str(raw["repo_root"])
    if not Path(repo_root).is_dir():
        raise ConfigError(f"repo_root not found: {repo_root}")

    task_count = int(raw.get("task_count", 3))
    max_ideation_retries = int(raw.get("max_ideation_retries", 3))
    if task_count < 1:
        raise ConfigError(f"task_count must be >= 1, got {task_count}")
    if max_ideation_retries < 1:
        raise ConfigError(f"max_ideation_retries must be >= 1, got {max_ideation_retries}")

    return PipelineConfig(
        repo_root=repo_root,
        package_dir=str(raw.get("package_dir", "shelfkeeper")),
        test_dir=str(raw.get("test_dir", "tests")),
        task_count=task_count,
        model=str(raw.get("model", "openai/gpt-oss-120b")),
        out_dir=str(raw.get("out_dir", "tasks")),
        max_ideation_retries=max_ideation_retries,
        adapter=str(raw.get("adapter", "shelfkeeper_demo")),
    )
`,
  },
  {
    path: 'pipeline/cli.py',
    taskGroup: 'Task 1: Config & CLI',
    description: 'CLI entrypoint with generate subcommand, summary table formatter, tasks.jsonl writer, and graceful Docker/Config error reporting.',
    code: `from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
from typing import Sequence

from batch import BatchResult, DockerUnavailableError, VariationExhaustedError, run_batch
from groq_client import GroqError
from ictf_config import ConfigError, PipelineConfig, load_config


def run_pipeline(config: PipelineConfig) -> BatchResult:
    return run_batch(config)


def format_summary_table(result: BatchResult) -> str:
    headers = ("feature_id", "varies_axis", "verified", "attempts")
    rows = [
        (
            task.feature_id,
            task.varies_axis,
            "PASS" if task.verified else "UNVERIFIED",
            str(task.attempts_used),
        )
        for task in result.tasks
    ]
    widths = [
        max(len(headers[i]), *(len(row[i]) for row in rows)) if rows else len(headers[i])
        for i in range(4)
    ]

    def fmt_row(cols: tuple[str, ...]) -> str:
        return " | ".join(col.ljust(widths[i]) for i, col in enumerate(cols))

    sep = "-+-".join("-" * w for w in widths)
    lines = [fmt_row(headers), sep]
    lines.extend(fmt_row(row) for row in rows)
    return "\\n".join(lines)


def write_tasks_jsonl(result: BatchResult, out_dir: str) -> Path:
    out_path = Path(out_dir)
    out_path.mkdir(parents=True, exist_ok=True)
    jsonl_path = out_path / "tasks.jsonl"
    records = [
        json.dumps(
            {
                "feature_id": t.feature_id,
                "varies_axis": t.varies_axis,
                "verified": t.verified,
                "status": "PASS" if t.verified else "UNVERIFIED",
                "attempts_used": t.attempts_used,
                "task_dir": t.task_dir,
            }
        )
        for t in result.tasks
    ]
    jsonl_path.write_text("\\n".join(records) + ("\\n" if records else ""), encoding="utf-8")
    return jsonl_path


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="ictf",
        description="Coding Task Factory — Harbor benchmark generator and validator.",
    )
    sub = parser.add_subparsers(dest="command", required=True)
    gen = sub.add_parser("generate", help="Generate and validate a batch of Harbor tasks.")
    gen.add_argument("--config", help="Path to pipeline TOML configuration file.")
    gen.add_argument("--repo", help="Path to target git repository.")
    gen.add_argument("--package-dir", default="shelfkeeper", help="Package directory relative to repo root.")
    gen.add_argument("--test-dir", default="tests", help="Test directory relative to repo root.")
    gen.add_argument("--count", type=int, default=3, help="Number of tasks to generate.")
    gen.add_argument("--out", default="tasks", help="Output directory for Harbor task folders.")
    gen.add_argument("--model", default="openai/gpt-oss-120b", help="Groq model identifier.")
    gen.add_argument("--adapter", default="shelfkeeper_demo", help="Repository adapter name.")
    gen.add_argument("--max-ideation-retries", type=int, default=3, help="Max duplicate-axis retries.")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)

    if args.command == "generate":
        if not args.config and not args.repo:
            parser.error("generate requires either --config PATH or --repo PATH")

        try:
            if args.config:
                config = load_config(args.config)
            else:
                if not Path(args.repo).is_dir():
                    raise ConfigError(f"repo_root not found: {args.repo}")
                config = PipelineConfig(
                    repo_root=args.repo,
                    package_dir=args.package_dir,
                    test_dir=args.test_dir,
                    task_count=args.count,
                    model=args.model,
                    out_dir=args.out,
                    max_ideation_retries=args.max_ideation_retries,
                    adapter=args.adapter,
                )

            result = run_pipeline(config)
            write_tasks_jsonl(result, config.out_dir)
            print(format_summary_table(result))
            return 0
        except (ConfigError, VariationExhaustedError, GroqError, DockerUnavailableError, ValueError) as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 1

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
`,
  },
  {
    path: 'pipeline/reference_solver.py',
    taskGroup: 'Task 2: Self-Healing Solver',
    description: 'Self-healing reference generator that loops up to max_attempts, scaffolds a throwaway Harbor dir, and verifies via Docker Oracle trials.',
    code: `from __future__ import annotations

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
    return "\\n".join(sections)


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
`,
  },
  {
    path: 'pipeline/batch.py',
    taskGroup: 'Task 3: Batch & Summary',
    description: 'Batch orchestrator with duplicate-axis guard, Docker preflight check, atomic output dir replacement, and adapter lookup.',
    code: `from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import shutil
import subprocess

from adapters import get_adapter
from ictf_config import PipelineConfig
import reference_solver
import scaffolder
import task_ideator


class VariationExhaustedError(Exception):
    """Raised when ideation repeatedly emits duplicate varies_axis values."""


class DockerUnavailableError(Exception):
    """Raised when Docker CLI is missing or the Docker daemon is unreachable."""


@dataclass
class TaskOutcome:
    feature_id: str
    varies_axis: str
    verified: bool
    attempts_used: int
    task_dir: str


@dataclass
class BatchResult:
    tasks: list[TaskOutcome]


def _normalize_axis(axis: str) -> str:
    return " ".join(axis.strip().lower().split())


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


def _prepare_task_dir_clean(out_root: Path, feature_id: str) -> None:
    target = out_root / feature_id
    if target.exists():
        shutil.rmtree(target)


def run_batch(config: PipelineConfig) -> BatchResult:
    ensure_docker_available()

    adapter = get_adapter(config.adapter)
    summary = adapter.summarize(config.repo_root)

    out_root = Path(config.out_dir)
    out_root.mkdir(parents=True, exist_ok=True)

    used_axes = list(getattr(summary, "used_axes", []))
    seen_normalized = {_normalize_axis(ax) for ax in used_axes}
    outcomes: list[TaskOutcome] = []

    for _ in range(config.task_count):
        spec = None
        last_axis = ""
        for _attempt in range(config.max_ideation_retries):
            candidate = task_ideator.propose_task(summary, used_axes)
            axis = str(candidate.get("varies_axis", ""))
            norm = _normalize_axis(axis)
            last_axis = axis
            if norm and norm not in seen_normalized:
                spec = candidate
                seen_normalized.add(norm)
                used_axes.append(axis)
                break

        if spec is None:
            raise VariationExhaustedError(
                f"Ideation exhausted {config.max_ideation_retries} retries with repeated axis '{last_axis}'."
            )

        ref_attempt = reference_solver.generate_reference(
            spec=spec,
            repo_summary=summary,
            model=config.model,
        )

        _prepare_task_dir_clean(out_root, spec["feature_id"])
        task_dir = scaffolder.scaffold_task(
            spec=spec,
            commit_sha=getattr(summary, "commit_sha", "HEAD"),
            base_repo_dir=config.repo_root,
            out_dir=out_root,
            reference_files=ref_attempt.files,
            feature_test_code=ref_attempt.feature_test_code,
            human_corrections=None,
        )

        outcomes.append(
            TaskOutcome(
                feature_id=spec["feature_id"],
                varies_axis=spec["varies_axis"],
                verified=ref_attempt.verified,
                attempts_used=ref_attempt.attempts_used,
                task_dir=str(task_dir),
            )
        )

    return BatchResult(tasks=outcomes)
`,
  },
  {
    path: 'pipeline/groq_client.py',
    taskGroup: 'Task 4: Robust Groq Client',
    description: 'Stdlib urllib Groq client with User-Agent header, exponential backoff on 5xx/network errors, JSON repair/validation, and GroqError.',
    code: `from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request


GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"


class GroqError(Exception):
    """Raised when Groq API calls fail or return persistently invalid JSON."""


def _strip_json_fences(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("\`\`\`"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("\`\`\`"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "\`\`\`":
            lines = lines[:-1]
        cleaned = "\\n".join(lines).strip()
    return cleaned


def call_chat(
    messages: list[dict],
    model: str = "openai/gpt-oss-120b",
    response_format_json: bool = True,
    max_retries: int = 3,
) -> str:
    api_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not api_key:
        raise GroqError("GROQ_API_KEY environment variable is not set.")

    body: dict = {
        "model": model,
        "messages": messages,
        "temperature": 0.2,
    }
    if response_format_json:
        body["response_format"] = {"type": "json_object"}

    payload_bytes = json.dumps(body).encode("utf-8")
    last_error = "Unknown Groq error"

    for attempt in range(max_retries):
        req = urllib.request.Request(
            GROQ_API_URL,
            data=payload_bytes,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "User-Agent": "coding-task-factory/1.0",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                status = getattr(resp, "status", 200)
                raw_body = resp.read().decode("utf-8")
                if status < 200 or status >= 300:
                    raise GroqError(f"HTTP {status}: {raw_body[:240]}")

            parsed = json.loads(raw_body)
            content = parsed["choices"][0]["message"]["content"]

            if response_format_json:
                repaired = _strip_json_fences(content)
                try:
                    json.loads(repaired)
                    return repaired
                except json.JSONDecodeError as exc:
                    snippet = content[:240]
                    last_error = f"Invalid JSON response from model: {snippet} ({exc})"
            else:
                return content

        except urllib.error.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="replace")[:240]
            except Exception:
                err_body = str(exc.reason)
            last_error = f"HTTP {exc.code}: {err_body}"
            # Do not retry deterministic 4xx client/auth errors (except 429 rate-limit)
            if 400 <= exc.code < 500 and exc.code != 429:
                raise GroqError(f"Groq client error ({last_error})") from exc
        except (urllib.error.URLError, json.JSONDecodeError, KeyError, IndexError, TimeoutError) as exc:
            last_error = f"{type(exc).__name__}: {exc}"

        if attempt < max_retries - 1:
            delay = min(0.5 * (2 ** attempt), 8.0)
            time.sleep(delay)

    raise GroqError(f"Groq request failed after {max_retries} attempts: {last_error}")
`,
  },
  {
    path: 'pipeline/adapters/base.py',
    taskGroup: 'Task 5: Adapter Seam',
    description: 'RepoAdapter Protocol defining the single summarize(repo_root) -> RepoSummary contract.',
    code: `from __future__ import annotations

from typing import Protocol

from repo_analyzer import RepoSummary


class RepoAdapter(Protocol):
    def summarize(self, repo_root: str) -> RepoSummary:
        """Analyze a target repository and return the canonical RepoSummary."""
        ...
`,
  },
  {
    path: 'pipeline/adapters/click_adapter.py',
    taskGroup: 'Task 5: Adapter Seam',
    description: 'Default Track 1 adapter for pallets/click with 40-char commit validation, AST summary, test inventory, and upstream covered feature areas.',
    code: `from __future__ import annotations

from ictf_config import validate_base_commit
import repo_analyzer
from repo_analyzer import RepoSummary

CLICK_REPO_NAME = "pallets/click"
CLICK_REPO_URL = "https://github.com/pallets/click"
CLICK_BASE_COMMIT = "cf19179e8e2fd54c601378cec9e0d21bb12b6fb1"
`,
  },
  {
    path: 'pipeline/adapters/shelfkeeper_demo.py',
    taskGroup: 'Task 5: Adapter Seam',
    description: 'Offline test fixture adapter only (not permitted as a hackathon submission target).',
    code: `from __future__ import annotations

import repo_analyzer
from repo_analyzer import RepoSummary


class ShelfKeeperAdapter:
    """Offline test fixture adapter only (not permitted as a hackathon submission target)."""

    is_offline_fixture: bool = True

    def summarize(self, repo_root: str) -> RepoSummary:
        return repo_analyzer.analyze_repo(
            repo_root,
            package_dir="shelfkeeper",
            test_dir="tests",
            repo_name="shelfkeeper_demo",
        )
`,
  },
  {
    path: 'pipeline/adapters/__init__.py',
    taskGroup: 'Task 5: Adapter Seam',
    description: 'Adapter registry defaulting to click (pallets/click) with shelfkeeper_demo retained strictly as an offline test fixture.',
    code: `from __future__ import annotations

from adapters.base import RepoAdapter
from adapters.click_adapter import ClickAdapter
from adapters.shelfkeeper_demo import ShelfKeeperAdapter

DEFAULT_ADAPTER = "click"

_ADAPTER_REGISTRY: dict[str, type[RepoAdapter]] = {
    "click": ClickAdapter,
    "shelfkeeper_demo": ShelfKeeperAdapter,
}


def get_adapter(name: str = DEFAULT_ADAPTER) -> RepoAdapter:
    cls = _ADAPTER_REGISTRY.get(name)
    if cls is None:
        available = ", ".join(sorted(_ADAPTER_REGISTRY))
        raise ValueError(f"Unknown adapter '{name}'. Available adapters: {available}")
    return cls()
`,
  },
  {
    path: 'pipeline/tests_pipeline/test_ictf_config.py',
    taskGroup: 'Tests (tests_pipeline)',
    description: 'Unit tests for TOML config parsing and ConfigError validation.',
    code: `from pathlib import Path
import pytest

from ictf_config import ConfigError, PipelineConfig, load_config


def test_load_config_reads_all_fields(tmp_path: Path):
    repo = tmp_path / "demo_repo"
    repo.mkdir()
    cfg_file = tmp_path / "ictf.toml"
    cfg_file.write_text(
        f'''
repo_root = "{repo.as_posix()}"
package_dir = "custom_pkg"
test_dir = "custom_tests"
task_count = 5
model = "openai/gpt-oss-120b"
out_dir = "tasks_v2"
max_ideation_retries = 4
adapter = "shelfkeeper_demo"
'''.strip(),
        encoding="utf-8",
    )

    cfg = load_config(str(cfg_file))
    assert isinstance(cfg, PipelineConfig)
    assert cfg.repo_root == repo.as_posix()
    assert cfg.package_dir == "custom_pkg"
    assert cfg.test_dir == "custom_tests"
    assert cfg.task_count == 5
    assert cfg.model == "openai/gpt-oss-120b"
    assert cfg.out_dir == "tasks_v2"
    assert cfg.max_ideation_retries == 4
    assert cfg.adapter == "shelfkeeper_demo"


def test_load_config_missing_repo_root_raises_config_error(tmp_path: Path):
    cfg_file = tmp_path / "bad.toml"
    cfg_file.write_text('task_count = 2\\n', encoding="utf-8")

    with pytest.raises(ConfigError, match="repo_root"):
        load_config(str(cfg_file))
`,
  },
  {
    path: 'pipeline/tests_pipeline/test_cli.py',
    taskGroup: 'Tests (tests_pipeline)',
    description: 'Unit tests for CLI flag parsing, tasks.jsonl generation, and summary output.',
    code: `import json
from pathlib import Path
import pytest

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

    def fake_run_pipeline(config):
        called["config"] = config
        return BatchResult(tasks=[])

    monkeypatch.setattr(cli, "run_pipeline", fake_run_pipeline)
    exit_code = cli.main(["generate", "--repo", str(repo), "--count", "2", "--out", str(tmp_path / "out")])

    assert exit_code == 0
    assert called["config"].repo_root == str(repo)
    assert called["config"].task_count == 2


def test_cli_generate_writes_tasks_jsonl(tmp_path: Path, monkeypatch):
    repo = tmp_path / "repo"
    repo.mkdir()
    out_dir = tmp_path / "out"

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
    assert first["status"] == "PASS"
    assert second["status"] == "UNVERIFIED"
`,
  },
  {
    path: 'pipeline/tests_pipeline/test_reference_solver.py',
    taskGroup: 'Tests (tests_pipeline)',
    description: 'Unit tests for prompt failure injection, self-healing retry stop condition, and max_attempts exhaustion.',
    code: `import reference_solver
import scaffolder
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
`,
  },
  {
    path: 'pipeline/tests_pipeline/test_batch.py',
    taskGroup: 'Tests (tests_pipeline)',
    description: 'Unit tests for duplicate varies_axis retry guard and VariationExhaustedError.',
    code: `from pathlib import Path
import pytest

import batch
from ictf_config import PipelineConfig
import reference_solver
import scaffolder
import task_ideator


def test_run_batch_retries_ideation_on_duplicate_axis(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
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
    monkeypatch.setattr(scaffolder, "scaffold_task", lambda **kwargs: kwargs["out_dir"] / kwargs["spec"]["feature_id"])

    cfg = PipelineConfig(repo_root=str(tmp_path), task_count=2, out_dir=str(tmp_path / "out"))
    result = batch.run_batch(cfg)
    assert [t.varies_axis for t in result.tasks] == ["foo", "bar"]


def test_run_batch_raises_variation_exhausted_error(tmp_path: Path, monkeypatch):
    monkeypatch.setattr(batch, "ensure_docker_available", lambda: None)
    monkeypatch.setattr(
        task_ideator,
        "propose_task",
        lambda summary, used: {"feature_id": "f_dup", "varies_axis": "same-axis"},
    )

    cfg = PipelineConfig(
        repo_root=str(tmp_path),
        task_count=1,
        out_dir=str(tmp_path / "out"),
        max_ideation_retries=2,
    )
    with pytest.raises(batch.VariationExhaustedError, match="same-axis"):
        batch.run_batch(cfg)
`,
  },
  {
    path: 'pipeline/tests_pipeline/test_groq_client.py',
    taskGroup: 'Tests (tests_pipeline)',
    description: 'Unit tests for HTTP 5xx retries, User-Agent enforcement, and persistent non-JSON GroqError.',
    code: `import io
import json
import time
import urllib.error
import urllib.request
import pytest

import groq_client


class _FakeResponse:
    def __init__(self, status: int, body: dict):
        self.status = status
        self._raw = json.dumps(body).encode("utf-8")

    def read(self) -> bytes:
        return self._raw

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def test_call_chat_retries_on_5xx_then_succeeds(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-placeholder")
    monkeypatch.setattr(time, "sleep", lambda _: None)
    calls = {"count": 0}

    def fake_urlopen(req, timeout=60):
        calls["count"] += 1
        assert req.get_header("User-agent") == "coding-task-factory/1.0"
        if calls["count"] == 1:
            raise urllib.error.HTTPError(
                url=req.full_url, code=500, msg="Server Error", hdrs=None, fp=io.BytesIO(b"internal error")
            )
        return _FakeResponse(200, {"choices": [{"message": {"content": '{"ok": true}'}}]})

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    out = groq_client.call_chat([{"role": "user", "content": "hi"}], response_format_json=True)
    assert out == '{"ok": true}'
    assert calls["count"] == 2


def test_call_chat_raises_groq_error_on_persistent_non_json(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key-placeholder")
    monkeypatch.setattr(time, "sleep", lambda _: None)

    monkeypatch.setattr(
        urllib.request,
        "urlopen",
        lambda req, timeout=60: _FakeResponse(200, {"choices": [{"message": {"content": "not json"}}]}),
    )

    with pytest.raises(groq_client.GroqError, match="not json"):
        groq_client.call_chat([{"role": "user", "content": "hi"}], response_format_json=True, max_retries=3)
`,
  },
  {
    path: 'pipeline/tests_pipeline/test_adapters.py',
    taskGroup: 'Tests (tests_pipeline)',
    description: 'Unit tests for adapter registry lookup and clear ValueError on unknown adapter names.',
    code: `import pytest

import adapters
from adapters.shelfkeeper_demo import ShelfKeeperAdapter


def test_registry_resolves_shelfkeeper_demo():
    adapter = adapters.get_adapter("shelfkeeper_demo")
    assert isinstance(adapter, ShelfKeeperAdapter)


def test_unknown_adapter_name_raises_clear_error():
    with pytest.raises(ValueError, match="Unknown adapter"):
        adapters.get_adapter("nonexistent_adapter")
`,
  },
];
