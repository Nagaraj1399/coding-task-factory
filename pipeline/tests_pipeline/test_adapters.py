from __future__ import annotations

from pathlib import Path
import pytest

import adapters
from adapters.click_adapter import (
    CLICK_BASE_COMMIT,
    CLICK_PACKAGE_DIR,
    CLICK_REPO_URL,
    CLICK_TEST_DIR,
    ClickAdapter,
)
from adapters.shelfkeeper_demo import ShelfKeeperAdapter
from ictf_config import ConfigError
import repo_analyzer


def test_default_adapter_is_click():
    assert adapters.DEFAULT_ADAPTER == "click"
    adapter = adapters.get_adapter()
    assert isinstance(adapter, ClickAdapter)


def test_registry_resolves_click():
    adapter = adapters.get_adapter("click")
    assert isinstance(adapter, ClickAdapter)
    assert adapter.repo_url == CLICK_REPO_URL == "https://github.com/pallets/click"
    assert adapter.base_commit == CLICK_BASE_COMMIT == "cf19179e8e2fd54c601378cec9e0d21bb12b6fb1"
    assert len(adapter.base_commit) == 40
    assert adapter.package_dir == CLICK_PACKAGE_DIR == "src/click"
    assert adapter.test_dir == CLICK_TEST_DIR == "tests"


def test_click_adapter_rejects_invalid_base_commit():
    with pytest.raises(ConfigError, match="40 hexadecimal"):
        ClickAdapter(base_commit="cf19179")


def test_click_adapter_summarize_builds_ast_tests_and_covered_areas(tmp_path: Path):
    pkg = tmp_path / "src" / "click"
    pkg.mkdir(parents=True)
    (pkg / "__init__.py").write_text("__all__ = ['Command', 'echo']\n", encoding="utf-8")
    (pkg / "core.py").write_text(
        "class Command:\n"
        "    def invoke(self, ctx):\n"
        "        return None\n\n"
        "def echo(message):\n"
        "    return message\n",
        encoding="utf-8",
    )

    tests_dir = tmp_path / "tests"
    tests_dir.mkdir()
    (tests_dir / "test_basic.py").write_text(
        "def test_command_runs():\n"
        "    assert True\n\n"
        "def test_echo_output():\n"
        "    assert True\n",
        encoding="utf-8",
    )

    summary = ClickAdapter().summarize(str(tmp_path))
    assert summary.repo_name == "pallets/click"
    assert summary.repo_url == "https://github.com/pallets/click"
    assert summary.package_dir == "src/click"
    assert summary.test_dir == "tests"
    assert summary.commit_sha == CLICK_BASE_COMMIT
    assert "src/click/core.py" in summary.modules
    assert any("Command" in line and "echo" in line for line in summary.ast_overview)
    assert "tests/test_basic.py" in summary.existing_tests
    assert summary.existing_tests["tests/test_basic.py"] == ["test_command_runs", "test_echo_output"]
    assert len(summary.covered_feature_areas) >= 10


def test_registry_retains_shelfkeeper_demo_as_offline_fixture():
    adapter = adapters.get_adapter("shelfkeeper_demo")
    assert isinstance(adapter, ShelfKeeperAdapter)
    assert getattr(adapter, "is_offline_fixture", False) is True


def test_innodata_real_spike_is_not_registered():
    with pytest.raises(ValueError, match="Unknown adapter"):
        adapters.get_adapter("innodata_real")


def test_unknown_adapter_name_raises_clear_error():
    with pytest.raises(ValueError, match="Unknown adapter") as exc_info:
        adapters.get_adapter("nonexistent_adapter")
    msg = str(exc_info.value)
    assert "nonexistent_adapter" in msg
    assert "click" in msg


def test_shelfkeeper_adapter_summarize_matches_repo_analyzer_output():
    via_adapter = ShelfKeeperAdapter().summarize("sample_repo")
    direct = repo_analyzer.analyze_repo(
        "sample_repo",
        package_dir="shelfkeeper",
        test_dir="tests",
        repo_name="shelfkeeper_demo",
    )
    assert via_adapter == direct
