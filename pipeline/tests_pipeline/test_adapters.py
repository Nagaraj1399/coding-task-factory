from __future__ import annotations

import pytest

import adapters
from adapters.shelfkeeper_demo import ShelfKeeperAdapter
import repo_analyzer


def test_registry_resolves_shelfkeeper_demo():
    adapter = adapters.get_adapter("shelfkeeper_demo")
    assert isinstance(adapter, ShelfKeeperAdapter)


def test_unknown_adapter_name_raises_clear_error():
    with pytest.raises(ValueError, match="Unknown adapter") as exc_info:
        adapters.get_adapter("nonexistent_adapter")
    msg = str(exc_info.value)
    assert "nonexistent_adapter" in msg
    assert "shelfkeeper_demo" in msg


def test_shelfkeeper_adapter_summarize_matches_repo_analyzer_output():
    via_adapter = ShelfKeeperAdapter().summarize("sample_repo")
    direct = repo_analyzer.analyze_repo("sample_repo", package_dir="shelfkeeper", test_dir="tests")
    assert via_adapter == direct
