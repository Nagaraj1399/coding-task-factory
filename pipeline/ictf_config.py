from __future__ import annotations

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
