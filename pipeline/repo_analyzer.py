from __future__ import annotations

import ast
from dataclasses import dataclass, field
from pathlib import Path
import subprocess


@dataclass
class RepoSummary:
    repo_root: str
    package_dir: str
    test_dir: str
    commit_sha: str
    used_axes: list[str] = field(default_factory=list)
    modules: dict[str, str] = field(default_factory=dict)
    ast_overview: list[str] = field(default_factory=list)
    repo_name: str = ""
    repo_url: str = ""
    existing_tests: dict[str, list[str]] = field(default_factory=dict)
    covered_feature_areas: list[str] = field(default_factory=list)


def _git_head_sha(repo_root: Path) -> str:
    try:
        proc = subprocess.run(
            ["git", "-C", str(repo_root), "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            return proc.stdout.strip()
    except (OSError, subprocess.SubprocessError):
        pass  # not a git checkout or git missing: fall back to the all-zero SHA below
    return "0000000000000000000000000000000000000000"


def _extract_module_symbols(text: str) -> tuple[list[str], list[str]]:
    tree = ast.parse(text)
    classes: list[str] = []
    functions: list[str] = []
    for node in tree.body:
        if isinstance(node, ast.ClassDef):
            methods = [
                n.name
                for n in node.body
                if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))
                and not n.name.startswith("_")
            ]
            if methods:
                classes.append(f"{node.name}({', '.join(methods[:6])})")
            else:
                classes.append(node.name)
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            functions.append(node.name)
    return classes, functions


def _extract_test_names(test_file: Path) -> list[str]:
    names: list[str] = []
    tree = ast.parse(test_file.read_text(encoding="utf-8"))
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith("test_"):
            names.append(node.name)
        elif isinstance(node, ast.ClassDef) and node.name.startswith("Test"):
            for child in node.body:
                if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)) and child.name.startswith("test_"):
                    names.append(f"{node.name}::{child.name}")
    return names


def analyze_repo(
    repo_root: str,
    package_dir: str = "src/click",
    test_dir: str = "tests",
    *,
    repo_name: str = "",
    repo_url: str = "",
    default_commit_sha: str | None = None,
    covered_feature_areas: list[str] | None = None,
) -> RepoSummary:
    root = Path(repo_root)
    pkg_path = root / package_dir
    tests_path = root / test_dir

    modules: dict[str, str] = {}
    ast_overview: list[str] = []
    if pkg_path.is_dir():
        for py_file in sorted(pkg_path.rglob("*.py")):
            rel = py_file.relative_to(root).as_posix()
            text = py_file.read_text(encoding="utf-8")
            modules[rel] = text
            try:
                classes, functions = _extract_module_symbols(text)
            except SyntaxError:
                classes, functions = [], []
            parts: list[str] = []
            if classes:
                parts.append(f"classes=[{', '.join(classes)}]")
            if functions:
                parts.append(f"functions=[{', '.join(functions)}]")
            ast_overview.append(f"{rel}: {'; '.join(parts) or '(empty)'}")

    used_axes: list[str] = []
    existing_tests: dict[str, list[str]] = {}
    if tests_path.is_dir():
        for test_file in sorted(tests_path.rglob("test_*.py")):
            rel_test = test_file.relative_to(root).as_posix()
            try:
                test_names = _extract_test_names(test_file)
            except SyntaxError:
                test_names = []
            existing_tests[rel_test] = test_names
            used_axes.extend(test_names)

    head_sha = _git_head_sha(root)
    if head_sha == "0000000000000000000000000000000000000000" and default_commit_sha:
        head_sha = default_commit_sha

    return RepoSummary(
        repo_root=str(root),
        package_dir=package_dir,
        test_dir=test_dir,
        commit_sha=head_sha,
        used_axes=used_axes,
        modules=modules,
        ast_overview=ast_overview,
        repo_name=repo_name,
        repo_url=repo_url,
        existing_tests=existing_tests,
        covered_feature_areas=list(covered_feature_areas or []),
    )
