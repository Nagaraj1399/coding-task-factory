"""Select the relevant parts of a large repository for a feature, and apply model edits.

Sending whole modules to the model does not scale (click's core.py alone is ~3,800
lines). Instead the solver gets only the classes and functions a task mentions, and
the model replies with small search-and-replace edits that are applied here.
"""
from __future__ import annotations

import ast
from dataclasses import dataclass
import difflib
import re

DEFAULT_CONTEXT_CHAR_BUDGET = 16000
_IDENT_RE = re.compile(r"[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*")


class EditError(ValueError):
    """Raised when a model edit cannot be applied exactly once to its file."""


@dataclass
class Symbol:
    path: str
    name: str
    kind: str  # "class" or "function"
    start: int  # 1-based line numbers, inclusive
    end: int
    methods: dict[str, tuple[int, int]]


def index_symbols(modules: dict[str, str]) -> dict[str, list[Symbol]]:
    """Map each top-level class/function name to where it is defined."""
    index: dict[str, list[Symbol]] = {}
    for path, text in modules.items():
        try:
            tree = ast.parse(text)
        except SyntaxError:
            continue
        for node in tree.body:
            if isinstance(node, ast.ClassDef):
                methods = {
                    child.name: (child.lineno, child.end_lineno or child.lineno)
                    for child in node.body
                    if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef))
                }
                sym = Symbol(path, node.name, "class", _start_line(node), node.end_lineno or node.lineno, methods)
            elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                sym = Symbol(path, node.name, "function", _start_line(node), node.end_lineno or node.lineno, {})
            else:
                continue
            index.setdefault(node.name, []).append(sym)
    return index


def _start_line(node: ast.AST) -> int:
    decorators = getattr(node, "decorator_list", []) or []
    lines = [d.lineno for d in decorators] + [node.lineno]
    return min(lines)


def mentioned_names(text: str) -> tuple[set[str], set[tuple[str, str]]]:
    """Return bare identifiers and (Class, method) pairs mentioned in free text."""
    names: set[str] = set()
    pairs: set[tuple[str, str]] = set()
    for match in _IDENT_RE.findall(text):
        parts = [p for p in match.split(".") if p and p != "click"]
        names.update(parts)
        for left, right in zip(parts, parts[1:], strict=False):
            pairs.add((left, right))
    return names, pairs


def _lines(text: str, start: int, end: int) -> str:
    return "\n".join(text.splitlines()[start - 1 : end])


def _class_outline(text: str, sym: Symbol, include_methods: set[str]) -> str:
    """Class header, any methods asked for in full, and one-line signatures for the rest."""
    all_lines = text.splitlines()
    first_method_line = min((s for s, _ in sym.methods.values()), default=sym.end + 1)
    header = "\n".join(all_lines[sym.start - 1 : min(first_method_line - 1, sym.start + 40)])
    parts = [header]
    for name, (start, end) in sorted(sym.methods.items(), key=lambda kv: kv[1][0]):
        if name in include_methods:
            parts.append(_lines(text, start, end))
        else:
            signature = all_lines[start - 1].rstrip()
            parts.append(f"{signature}  # ... body omitted ...")
    return "\n\n".join(parts)


def build_context(
    spec: dict,
    modules: dict[str, str],
    budget_chars: int = DEFAULT_CONTEXT_CHAR_BUDGET,
    always_include: tuple[str, ...] = (),
    extra_text: str = "",
) -> tuple[str, list[str]]:
    """Build a compact code context for the spec. Returns (context_text, touched_paths).

    extra_text (e.g. the previous attempt's failure output) adds the functions and methods it
    defines or calls, so a retry can see the full code it tried, and failed, to edit.
    """
    spec_text = "\n".join(
        str(v)
        for key in ("title", "context", "requirements", "acceptance_criteria", "public_api_signatures", "feature_test_ideas")
        for v in (spec.get(key) if isinstance(spec.get(key), list) else [spec.get(key, "")])
    )
    names, pairs = mentioned_names(spec_text)
    index = index_symbols(modules)
    if extra_text:
        called = set(re.findall(r"\bdef\s+(\w+)", extra_text)) | set(re.findall(r"\.(\w+)\(", extra_text))
        names |= {n for n in called if n in index or any(n in s.methods for syms in index.values() for s in syms if s.kind == "class")}

    wanted_methods: dict[str, set[str]] = {}
    for cls, meth in pairs:
        wanted_methods.setdefault(cls, set()).add(meth)

    chunks: list[tuple[int, str, str]] = []  # (priority, path, text)
    for name in sorted(names):
        for sym in index.get(name, []):
            text = modules[sym.path]
            if sym.kind == "class":
                methods = set(wanted_methods.get(name, set())) | {"__init__"}
                methods |= {m for m in sym.methods if m in names}
                body = _class_outline(text, sym, methods)
                priority = 0 if name in wanted_methods else 1
            else:
                body = _lines(text, sym.start, sym.end)
                priority = 2
            chunks.append((priority, sym.path, f"# --- {sym.path}: {sym.kind} {name} (lines {sym.start}-{sym.end}) ---\n{body}"))

    for path in always_include:
        if path in modules:
            chunks.append((3, path, f"# --- {path} (full file) ---\n{modules[path]}"))

    chunks.sort(key=lambda c: (c[0], len(c[2])))
    selected: list[str] = []
    touched: list[str] = []
    used = 0
    for _, path, chunk in chunks:
        if used + len(chunk) > budget_chars:
            if len(chunk) > budget_chars // 2 and used < budget_chars // 2:
                chunk = chunk[: budget_chars // 2] + "\n# ... truncated ..."
            else:
                continue
        selected.append(chunk)
        used += len(chunk)
        if path not in touched:
            touched.append(path)
    return "\n\n".join(selected), touched


def _nearest_lines(text: str, search: str, radius: int = 12, max_chars: int = 1800) -> str:
    """The real lines around the best match for the first line of a failed search."""
    lines = text.splitlines()
    first = next((ln.strip() for ln in search.splitlines() if ln.strip()), "")
    if not first or not lines:
        return ""
    stripped = [ln.strip() for ln in lines]
    idx = None
    named = re.search(r"\b(def|class)\s+([A-Za-z_][A-Za-z0-9_]*)", search)
    if named:
        prefix = f"{named.group(1)} {named.group(2)}"
        idx = next((i for i, ln in enumerate(stripped) if ln.startswith(prefix) and ln[len(prefix):len(prefix) + 1] in "(:"), None)
    if idx is None:
        best = difflib.get_close_matches(first, stripped, n=1, cutoff=0.5)
        if not best:
            return ""
        idx = stripped.index(best[0])
    lo, hi = max(0, idx - radius), min(len(lines), idx + radius + 1)
    snippet = "\n".join(lines[lo:hi])
    return snippet[:max_chars]


def _find_rstripped(current: str, search: str) -> tuple[int, int] | None:
    """Locate search ignoring trailing whitespace on each line; return (start, end) if unique."""
    cur_lines = current.splitlines(keepends=True)
    want = [ln.rstrip() for ln in search.splitlines()]
    while want and not want[-1]:
        want.pop()
    if not want:
        return None
    n = len(want)
    hits = [
        i for i in range(len(cur_lines) - n + 1)
        if [ln.rstrip() for ln in cur_lines[i : i + n]] == want
    ]
    if len(hits) != 1:
        return None
    start = sum(len(ln) for ln in cur_lines[: hits[0]])
    end = start + sum(len(ln) for ln in cur_lines[hits[0] : hits[0] + n])
    return start, end


def _find_indent_tolerant(current: str, search: str) -> tuple[int, int, str, str] | None:
    """Locate search ignoring leading whitespace on each line.

    Models often copy the right lines with the wrong indentation. Returns
    (start, end, real_indent, search_indent) when exactly one place matches.
    """
    cur_lines = current.splitlines(keepends=True)
    search_lines = search.splitlines()
    while search_lines and not search_lines[-1].strip():
        search_lines.pop()
    while search_lines and not search_lines[0].strip():
        search_lines.pop(0)
    if not search_lines:
        return None
    want = [ln.strip() for ln in search_lines]
    n = len(want)
    hits = [i for i in range(len(cur_lines) - n + 1) if [ln.strip() for ln in cur_lines[i : i + n]] == want]
    if len(hits) != 1:
        return None
    first_real = cur_lines[hits[0]]
    real_indent = first_real[: len(first_real) - len(first_real.lstrip())]
    search_indent = search_lines[0][: len(search_lines[0]) - len(search_lines[0].lstrip())]
    start = sum(len(ln) for ln in cur_lines[: hits[0]])
    end = start + sum(len(ln) for ln in cur_lines[hits[0] : hits[0] + n])
    return start, end, real_indent, search_indent


def _reindent(text: str, old_indent: str, new_indent: str) -> str:
    """Shift every line that starts with old_indent so it starts with new_indent instead."""
    out = []
    for line in text.splitlines(keepends=True):
        if line.strip() and line.startswith(old_indent):
            out.append(new_indent + line[len(old_indent):])
        else:
            out.append(line)
    return "".join(out)


def is_safe_relative_path(path: str) -> bool:
    """True for a plain relative POSIX path that stays inside the repository (no '..', no absolute path)."""
    if not isinstance(path, str) or not path.strip() or "\\" in path or "\x00" in path:
        return False
    parts = path.split("/")
    return not path.startswith("/") and ":" not in parts[0] and all(p not in ("", ".", "..") for p in parts)


def apply_edits(modules: dict[str, str], edits: list[dict], new_files: dict[str, str] | None = None) -> dict[str, str]:
    """Apply edits to module texts.

    Each edit is either {"path", "search", "replace"} (search must match exactly once,
    trailing whitespace ignored as a fallback) or {"path", "append"} to add code at the
    end of an existing file.
    """
    changed: dict[str, str] = {}
    for i, edit in enumerate(edits, start=1):
        path = str(edit.get("path", "")).strip()
        if not path:
            raise EditError(f"Edit {i} is missing 'path'.")
        if path not in changed and path not in modules:
            raise EditError(f"Edit {i} targets '{path}', which is not a file in the repository package.")
        current = changed.get(path, modules.get(path, ""))

        if isinstance(edit.get("append"), str) and "search" not in edit:
            addition = edit["append"]
            changed[path] = current.rstrip("\n") + "\n\n\n" + addition.strip("\n") + "\n"
            continue

        search = edit.get("search")
        replace = edit.get("replace")
        if not isinstance(search, str) or not isinstance(replace, str):
            raise EditError(f"Edit {i} must have string fields 'path', 'search' and 'replace' (or 'path' and 'append').")
        if not search.strip():
            raise EditError(f"Edit {i} for '{path}' has an empty 'search' string; use 'append' to add new code.")

        count = current.count(search)
        if count == 1:
            changed[path] = current.replace(search, replace, 1)
            continue
        if count > 1:
            raise EditError(
                f"Edit {i} for '{path}': the 'search' text matches {count} places. Include more surrounding lines "
                "so it matches exactly once."
            )
        span = _find_rstripped(current, search)
        if span is not None:
            start, end = span
            tail = "\n" if current[start:end].endswith("\n") and not replace.endswith("\n") else ""
            changed[path] = current[:start] + replace + tail + current[end:]
            continue
        loose = _find_indent_tolerant(current, search)
        if loose is not None:
            start, end, real_indent, search_indent = loose
            fixed = _reindent(replace, search_indent, real_indent) if real_indent != search_indent else replace
            tail = "\n" if current[start:end].endswith("\n") and not fixed.endswith("\n") else ""
            changed[path] = current[:start] + fixed + tail + current[end:]
            continue
        nearby = _nearest_lines(current, search)
        hint = f"\nThe closest real lines in '{path}' are:\n{nearby}" if nearby else ""
        raise EditError(
            f"Edit {i} for '{path}': the 'search' text was not found. Copy it exactly from the code shown, "
            f"including indentation, or use 'append' to add new top-level code. Search began with: {search[:120]!r}"
            + hint
        )
    for path, content in (new_files or {}).items():
        if not is_safe_relative_path(path):
            raise EditError(f"new_files path '{path}' must be a relative path inside the repository.")
        if path in modules:
            raise EditError(f"'{path}' already exists; change it with an edit instead of new_files.")
        changed[path] = content
    return changed
