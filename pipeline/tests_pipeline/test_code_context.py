from __future__ import annotations

import pytest

import code_context

MODULE = '''import os


class Widget:
    """A widget."""

    def __init__(self, name):
        self.name = name

    def render(self):
        return f"<{self.name}>"

    def resize(self, size):
        return size * 2


def helper(value):
    return value + 1


def unrelated():
    return "x" * 500
'''


def test_build_context_includes_mentioned_methods_and_outlines_the_rest():
    spec = {"title": "Widget borders", "requirements": ["Change Widget.render to add a border"]}
    text, touched = code_context.build_context(spec, {"pkg/widget.py": MODULE})
    assert touched == ["pkg/widget.py"]
    assert 'return f"<{self.name}>"' in text  # render body included
    assert "def resize(self, size):  # ... body omitted ..." in text
    assert "unrelated" not in text


def test_build_context_respects_budget():
    big = {f"pkg/m{i}.py": f"def fn{i}():\n" + "    x = 1\n" * 400 for i in range(5)}
    spec = {"requirements": [" ".join(f"fn{i}" for i in range(5))]}
    text, _ = code_context.build_context(spec, big, budget_chars=3000)
    assert len(text) <= 3000 + 200


def test_apply_edits_replaces_exactly_once():
    out = code_context.apply_edits(
        {"pkg/widget.py": MODULE},
        [{"path": "pkg/widget.py", "search": "        return size * 2", "replace": "        return size * 3"}],
    )
    assert "return size * 3" in out["pkg/widget.py"]
    assert "return size * 2" not in out["pkg/widget.py"]


def test_apply_edits_rejects_missing_and_ambiguous_search():
    mods = {"pkg/widget.py": MODULE}
    with pytest.raises(code_context.EditError, match="not found"):
        code_context.apply_edits(mods, [{"path": "pkg/widget.py", "search": "nope", "replace": "x"}])
    with pytest.raises(code_context.EditError, match=r"matches \d+ places"):
        code_context.apply_edits(mods, [{"path": "pkg/widget.py", "search": "return", "replace": "yield"}])
    with pytest.raises(code_context.EditError, match="not a file"):
        code_context.apply_edits(mods, [{"path": "pkg/other.py", "search": "a", "replace": "b"}])


def test_apply_edits_chains_edits_and_adds_new_files():
    out = code_context.apply_edits(
        {"pkg/widget.py": MODULE},
        [
            {"path": "pkg/widget.py", "search": "def helper(value):", "replace": "def helper(value, step=1):"},
            {"path": "pkg/widget.py", "search": "    return value + 1", "replace": "    return value + step"},
        ],
        {"pkg/new.py": "X = 1\n"},
    )
    assert "def helper(value, step=1):\n    return value + step" in out["pkg/widget.py"]
    assert out["pkg/new.py"] == "X = 1\n"


def test_append_adds_code_at_end_of_file():
    out = code_context.apply_edits({"pkg/widget.py": MODULE}, [{"path": "pkg/widget.py", "append": "class Extra:\n    pass\n"}])
    assert out["pkg/widget.py"].endswith('return "x" * 500\n\n\nclass Extra:\n    pass\n')


def test_trailing_whitespace_differences_are_tolerated():
    out = code_context.apply_edits(
        {"pkg/widget.py": MODULE},
        [{"path": "pkg/widget.py", "search": "def helper(value):   \n    return value + 1   ", "replace": "def helper(value):\n    return value + 2"}],
    )
    assert "return value + 2\n" in out["pkg/widget.py"]


def test_not_found_error_shows_the_closest_real_lines():
    with pytest.raises(code_context.EditError) as info:
        code_context.apply_edits(
            {"pkg/widget.py": MODULE},
            [{"path": "pkg/widget.py", "search": "    def resize(self, new_size):\n        return new_size", "replace": "x"}],
        )
    message = str(info.value)
    assert "closest real lines" in message
    assert "def resize(self, size):" in message


def test_not_found_hint_prefers_the_named_function():
    with pytest.raises(code_context.EditError) as info:
        code_context.apply_edits(
            {"pkg/widget.py": MODULE},
            [{"path": "pkg/widget.py", "search": "def helper(x, y=2):\n    return 0", "replace": "x"}],
        )
    assert "def helper(value):" in str(info.value)


def test_apply_edits_tolerates_wrong_indentation():
    modules = {"src/pkg/core.py": "class A:\n    def f(self):\n        x = 1\n        return x\n"}
    edits = [{"path": "src/pkg/core.py", "search": "x = 1\nreturn x", "replace": "x = 2\nreturn x * 3"}]
    out = code_context.apply_edits(modules, edits)
    assert out["src/pkg/core.py"] == "class A:\n    def f(self):\n        x = 2\n        return x * 3\n"


def test_apply_edits_indent_tolerance_requires_unique_match():
    modules = {"src/pkg/core.py": "def f():\n    return 1\n\ndef g():\n    return 1\n"}
    edits = [{"path": "src/pkg/core.py", "search": "return 1", "replace": "return 2"}]
    import pytest
    with pytest.raises(code_context.EditError):
        code_context.apply_edits(modules, edits)


def test_build_context_expands_methods_named_in_failure_output():
    src = "class Option:\n    def __init__(self):\n        pass\n\n    def to_info_dict(self):\n        info = {'a': 1}\n        return info\n"
    modules = {"src/pkg/core.py": src}
    spec = {"title": "Add aliases to Option", "requirements": ["Option accepts aliases"]}
    without, _ = code_context.build_context(spec, modules)
    with_failure, _ = code_context.build_context(spec, modules, extra_text="out = obj.to_info_dict()\nAssertionError")
    assert "info = {'a': 1}" not in without
    assert "info = {'a': 1}" in with_failure


def test_new_files_must_stay_inside_the_repository():
    import pytest
    for bad in ["../outside.py", "/etc/passwd", "src/../../x.py", "C:/x.py", "src//x.py", ""]:
        with pytest.raises(code_context.EditError):
            code_context.apply_edits({}, [], {bad: "x = 1\n"})
    out = code_context.apply_edits({}, [], {"src/pkg/new_mod.py": "x = 1\n"})
    assert out == {"src/pkg/new_mod.py": "x = 1\n"}
