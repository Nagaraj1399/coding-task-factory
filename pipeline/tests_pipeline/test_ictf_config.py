from __future__ import annotations

from pathlib import Path
import pytest

from ictf_config import (
    ConfigError,
    DEFAULT_BASE_COMMIT,
    DEFAULT_REPO_URL,
    PipelineConfig,
    load_config,
    validate_base_commit,
)


def test_pipeline_config_defaults_match_track1_click_rules(tmp_path: Path):
    cfg = PipelineConfig(repo_root=str(tmp_path))
    assert cfg.task_count == 5
    assert cfg.adapter == "click"
    assert cfg.package_dir == "src/click"
    assert cfg.test_dir == "tests"
    assert cfg.repo_url == DEFAULT_REPO_URL == "https://github.com/pallets/click"
    assert cfg.base_commit == DEFAULT_BASE_COMMIT == "cf19179e8e2fd54c601378cec9e0d21bb12b6fb1"
    assert cfg.license == "BSD-3-Clause"
    assert cfg.language == "python"
    assert cfg.test_command == "pytest"


def test_load_config_reads_all_fields(tmp_path: Path):
    repo = tmp_path / "click_clone"
    repo.mkdir()
    custom_commit = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678"
    cfg_file = tmp_path / "ictf.toml"
    cfg_file.write_text(
        f'''
repo_root = "{repo.as_posix()}"
package_dir = "src/click"
test_dir = "tests"
task_count = 6
model = "openai/gpt-oss-120b"
out_dir = "tasks_click"
max_ideation_retries = 4
adapter = "click"
repo_url = "https://github.com/pallets/click"
base_commit = "{custom_commit}"
license = "BSD-3-Clause"
language = "python"
test_command = "pytest -q"
'''.strip(),
        encoding="utf-8",
    )

    cfg = load_config(str(cfg_file))
    assert isinstance(cfg, PipelineConfig)
    assert cfg.repo_root == repo.as_posix()
    assert cfg.package_dir == "src/click"
    assert cfg.test_dir == "tests"
    assert cfg.task_count == 6
    assert cfg.model == "openai/gpt-oss-120b"
    assert cfg.out_dir == "tasks_click"
    assert cfg.max_ideation_retries == 4
    assert cfg.adapter == "click"
    assert cfg.repo_url == "https://github.com/pallets/click"
    assert cfg.base_commit == custom_commit
    assert cfg.license == "BSD-3-Clause"
    assert cfg.language == "python"
    assert cfg.test_command == "pytest -q"


def test_load_config_defaults_task_count_to_five(tmp_path: Path):
    repo = tmp_path / "click_clone"
    repo.mkdir()
    cfg_file = tmp_path / "minimal.toml"
    cfg_file.write_text(f'repo_root = "{repo.as_posix()}"\n', encoding="utf-8")

    cfg = load_config(str(cfg_file))
    assert cfg.task_count == 5
    assert cfg.adapter == "click"
    assert cfg.base_commit == DEFAULT_BASE_COMMIT


def test_load_config_missing_repo_root_raises_config_error(tmp_path: Path):
    cfg_file = tmp_path / "bad.toml"
    cfg_file.write_text("task_count = 5\n", encoding="utf-8")

    with pytest.raises(ConfigError, match="repo_root"):
        load_config(str(cfg_file))


def test_base_commit_validation_rejects_short_or_non_hex_hashes(tmp_path: Path):
    with pytest.raises(ConfigError, match="40 hexadecimal"):
        validate_base_commit("cf19179")

    with pytest.raises(ConfigError, match="40 hexadecimal"):
        validate_base_commit("cf19179e8e2fd54c601378cec9e0d21bb12b6fb1a")

    with pytest.raises(ConfigError, match="40 hexadecimal"):
        validate_base_commit("z" * 40)

    with pytest.raises(ConfigError, match="40 hexadecimal"):
        PipelineConfig(repo_root=str(tmp_path), base_commit="1234567890")


def test_load_config_rejects_invalid_base_commit_in_toml(tmp_path: Path):
    repo = tmp_path / "click_clone"
    repo.mkdir()
    cfg_file = tmp_path / "bad_commit.toml"
    cfg_file.write_text(
        f'repo_root = "{repo.as_posix()}"\nbase_commit = "cf19179e8e2f"\n',
        encoding="utf-8",
    )

    with pytest.raises(ConfigError, match="40 hexadecimal"):
        load_config(str(cfg_file))
