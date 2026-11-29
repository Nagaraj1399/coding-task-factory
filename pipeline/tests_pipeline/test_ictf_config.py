from __future__ import annotations

from pathlib import Path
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
    cfg_file.write_text("task_count = 2\n", encoding="utf-8")

    with pytest.raises(ConfigError, match="repo_root"):
        load_config(str(cfg_file))
