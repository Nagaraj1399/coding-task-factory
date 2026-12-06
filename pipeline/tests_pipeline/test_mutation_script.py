"""Unit tests for scripts/mutation_test.py (no Docker, no git clone needed)."""
from __future__ import annotations

import importlib.util
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "mutation_test.py"


_spec = importlib.util.spec_from_file_location("mutation_test", SCRIPT)
mt = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(mt)


PATCH = """diff --git a/src/pkg/core.py b/src/pkg/core.py
--- a/src/pkg/core.py
+++ b/src/pkg/core.py
@@ -1,3 +1,8 @@
 def check(value, allowed):
+    # comment lines are never mutated
+    if value not in allowed and value != "":
+        raise ValueError("bad")
+    return True
"""


def test_added_lines_skips_comments_and_context():
    lines = [body.strip() for _, _, body in mt.added_lines(PATCH)]
    assert lines == ['if value not in allowed and value != "":', 'raise ValueError("bad")', "return True"]


def test_make_mutants_changes_exactly_one_added_line():
    mutants = mt.make_mutants(PATCH, limit=10)
    assert mutants, "expected at least one mutant"
    operators = {m["operator"] for m in mutants}
    assert {"and-to-or", "drop-raise"} <= operators
    for m in mutants:
        original = PATCH.splitlines()
        changed = m["patch"].splitlines()
        assert len(original) == len(changed)
        assert sum(a != b for a, b in zip(original, changed, strict=True)) == 1


def test_make_mutants_respects_limit():
    assert len(mt.make_mutants(PATCH, limit=2)) == 2


def test_node_path_converts_dotted_ids():
    assert mt._node_path("tests.test_x::test_y[a-b]") == "tests/test_x.py::test_y[a-b]"
    assert mt._node_path("tests.test_x") == "tests/test_x.py"


def test_read_base_commit_requires_full_sha(tmp_path):
    (tmp_path / "task.toml").write_text('base_commit = "' + "a" * 40 + '"\n', encoding="utf-8")
    assert mt.read_base_commit(tmp_path) == "a" * 40
    (tmp_path / "task.toml").write_text('base_commit = "abc123"\n', encoding="utf-8")
    with pytest.raises(ValueError):
        mt.read_base_commit(tmp_path)
