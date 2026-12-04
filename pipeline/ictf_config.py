from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
import tomllib

DEFAULT_REPO_URL = "https://github.com/pallets/click"
DEFAULT_BASE_COMMIT = "cf19179e8e2fd54c601378cec9e0d21bb12b6fb1"
DEFAULT_LICENSE = "BSD-3-Clause"
DEFAULT_LANGUAGE = "python"
DEFAULT_TEST_COMMAND = "pytest"
DEFAULT_PACKAGE_DIR = "src/click"
DEFAULT_TEST_DIR = "tests"
DEFAULT_ADAPTER = "click"
DEFAULT_TASK_COUNT = 5

_HEX_40_RE = re.compile(r"^[0-9a-fA-F]{40}$")


class ConfigError(Exception):
    """Raised when a pipeline configuration file is missing, malformed, or invalid."""


def validate_base_commit(base_commit: str) -> str:
    """Validate that base_commit is a full 40-character hexadecimal git commit hash."""
    cleaned = str(base_commit).strip()
    if not _HEX_40_RE.match(cleaned):
        raise ConfigError(
            f"base_commit must be exactly 40 hexadecimal characters, got '{base_commit}' (len={len(cleaned)})."
        )
    return cleaned.lower()


@dataclass
class PipelineConfig:
    repo_root: str
    package_dir: str = DEFAULT_PACKAGE_DIR
    test_dir: str = DEFAULT_TEST_DIR
    task_count: int = DEFAULT_TASK_COUNT
    model: str = "openai/gpt-oss-120b"
    out_dir: str = "tasks"
    max_ideation_retries: int = 3
    adapter: str = DEFAULT_ADAPTER
    repo_url: str = DEFAULT_REPO_URL
    base_commit: str = DEFAULT_BASE_COMMIT
    license: str = DEFAULT_LICENSE
    language: str = DEFAULT_LANGUAGE
    test_command: str = DEFAULT_TEST_COMMAND

    def __post_init__(self) -> None:
        self.base_commit = validate_base_commit(self.base_commit)
        if self.task_count < 1:
            raise ConfigError(f"task_count must be >= 1, got {self.task_count}")
        if self.max_ideation_retries < 1:
            raise ConfigError(
                f"max_ideation_retries must be >= 1, got {self.max_ideation_retries}"
            )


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

    task_count = int(raw.get("task_count", DEFAULT_TASK_COUNT))
    max_ideation_retries = int(raw.get("max_ideation_retries", 3))
    if task_count < 1:
        raise ConfigError(f"task_count must be >= 1, got {task_count}")
    if max_ideation_retries < 1:
        raise ConfigError(f"max_ideation_retries must be >= 1, got {max_ideation_retries}")

    base_commit = validate_base_commit(str(raw.get("base_commit", DEFAULT_BASE_COMMIT)))

    return PipelineConfig(
        repo_root=repo_root,
        package_dir=str(raw.get("package_dir", DEFAULT_PACKAGE_DIR)),
        test_dir=str(raw.get("test_dir", DEFAULT_TEST_DIR)),
        task_count=task_count,
        model=str(raw.get("model", "openai/gpt-oss-120b")),
        out_dir=str(raw.get("out_dir", "tasks")),
        max_ideation_retries=max_ideation_retries,
        adapter=str(raw.get("adapter", DEFAULT_ADAPTER)),
        repo_url=str(raw.get("repo_url", DEFAULT_REPO_URL)),
        base_commit=base_commit,
        license=str(raw.get("license", DEFAULT_LICENSE)),
        language=str(raw.get("language", DEFAULT_LANGUAGE)),
        test_command=str(raw.get("test_command", DEFAULT_TEST_COMMAND)),
    )
