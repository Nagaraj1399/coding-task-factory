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
    except Exception:
        pass
    return "0000000000000000000000000000000000000000"


def analyze_repo(
    repo_root: str,
    package_dir: str = "shelfkeeper",
    test_dir: str = "tests",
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
            tree = ast.parse(text)
            defs = [
                n.name
                for n in tree.body
                if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))
            ]
            ast_overview.append(f"{rel}: {', '.join(defs) or '(empty)'}")

    used_axes: list[str] = []
    if tests_path.is_dir():
        for test_file in sorted(tests_path.rglob("test_*.py")):
            tree = ast.parse(test_file.read_text(encoding="utf-8"))
            for node in tree.body:
                if isinstance(node, ast.FunctionDef) and node.name.startswith("test_"):
                    used_axes.append(node.name)

    return RepoSummary(
        repo_root=str(root),
        package_dir=package_dir,
        test_dir=test_dir,
        commit_sha=_git_head_sha(root),
        used_axes=used_axes,
        modules=modules,
        ast_overview=ast_overview,
    )
