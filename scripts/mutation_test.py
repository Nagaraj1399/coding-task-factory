#!/usr/bin/env python3
"""Mutation testing for generated task packages.

For every task folder this applies the reference ``solution.patch`` to a clean checkout of the
target repository, confirms the feature tests pass, then creates small deliberate faults
(mutants) in the lines the patch adds and reruns the feature tests. A mutant is *caught* when
at least one feature test fails. Mutants that do not compile are discarded, not counted.

Usage (run with a Python that has pytest installed, e.g. the click venv):
    python scripts/mutation_test.py --repo ~/click [--tasks tasks] [--evidence evidence] [--max-mutants 10]

Writes evidence/<task>/mutation_report.json and evidence/mutation_summary.md.
"""
from __future__ import annotations

import argparse
import json
import os
import py_compile
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SKIP_LINE = re.compile(r"^\s*(#|@|def |class |import |from |\"\"\"|'''|$)")

# (name, pattern, replacement). Applied to one added line at a time; first match only.
OPERATORS: list[tuple[str, str, str]] = [
    ("eq-to-neq", r" == ", " != "),
    ("neq-to-eq", r" != ", " == "),
    ("gte-to-lt", r" >= ", " < "),
    ("lte-to-gt", r" <= ", " > "),
    ("gt-to-lte", r" > ", " <= "),
    ("lt-to-gte", r" < ", " >= "),
    ("and-to-or", r" and ", " or "),
    ("or-to-and", r" or ", " and "),
    ("not-in-to-in", r" not in ", " in "),
    ("in-to-not-in", r"(?<!not) in (?!range)", " not in "),
    ("drop-not", r"\bif not ", "if "),
    ("negate-if", r"^(\s*)(el)?if (.+):\s*$", r"\1\2if not (\3):"),
    ("true-to-false", r"\bTrue\b", "False"),
    ("false-to-true", r"\bFalse\b", "True"),
    ("return-none", r"^(\s*)return (?!None\b)(.+)$", r"\1return None"),
    ("drop-raise", r"^(\s*)raise .+$", r"\1pass"),
]


def run(cmd: list[str], cwd: Path, timeout: int = 120, env: dict | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout, env=env)


def read_base_commit(task_dir: Path) -> str:
    text = (task_dir / "task.toml").read_text(encoding="utf-8")
    m = re.search(r'^base_commit\s*=\s*"([0-9a-f]{40})"', text, re.MULTILINE)
    if not m:
        raise ValueError(f"{task_dir}/task.toml has no 40-character base_commit")
    return m.group(1)


def added_lines(patch: str) -> list[tuple[int, str, str]]:
    """(index in patch lines, file path, line text without '+') for added source lines."""
    out = []
    current = ""
    for i, line in enumerate(patch.splitlines()):
        if line.startswith("+++ "):
            current = line[4:].removeprefix("b/").strip()
            continue
        if line.startswith("+") and not line.startswith("+++") and current.endswith(".py"):
            body = line[1:]
            if not SKIP_LINE.match(body):
                out.append((i, current, body))
    return out


def make_mutants(patch: str, limit: int) -> list[dict]:
    lines = patch.splitlines()
    mutants: list[dict] = []
    seen: set[tuple[int, str]] = set()
    candidates = added_lines(patch)
    # Spread mutants across lines: one operator per line per pass, then a second pass.
    for _pass in range(2):
        for idx, path, body in candidates:
            for name, pattern, repl in OPERATORS:
                if (idx, name) in seen:
                    continue
                mutated, n = re.subn(pattern, repl, body, count=1)
                if n == 0 or mutated == body:
                    continue
                seen.add((idx, name))
                new_lines = list(lines)
                new_lines[idx] = "+" + mutated
                mutants.append({
                    "id": len(mutants) + 1,
                    "file": path,
                    "operator": name,
                    "original": body.strip(),
                    "mutated": mutated.strip(),
                    "patch": "\n".join(new_lines) + "\n",
                })
                break
            if len(mutants) >= limit:
                return mutants
    return mutants


def _node_path(node_id: str) -> str:
    """tests.test_x::test_y[param] -> tests/test_x.py::test_y[param]"""
    module, _, rest = node_id.partition("::")
    return module.replace(".", "/") + ".py" + ("::" + rest if rest else "")


def changed_py_files(patch: str) -> list[str]:
    return sorted({m.group(1) for m in re.finditer(r"^\+\+\+ b/(\S+\.py)$", patch, re.MULTILINE)})


def mutate_task(task_dir: Path, repo: Path, limit: int, python: str) -> dict:
    name = task_dir.name
    patch_text = (task_dir / "solution" / "solution.patch").read_text(encoding="utf-8")
    test_files = sorted((task_dir / "tests").glob("test_feature_*.py"))
    if not test_files:
        raise ValueError(f"{name}: no tests/test_feature_*.py")
    test_file = test_files[0]
    base = read_base_commit(task_dir)

    work_root = Path(tempfile.mkdtemp(prefix=f"mut_{name}_"))
    work = work_root / "repo"
    try:
        run(["git", "clone", "-q", str(repo), str(work)], cwd=work_root, timeout=300)
        r = run(["git", "checkout", "-q", base], cwd=work)
        if r.returncode != 0:
            raise RuntimeError(f"{name}: cannot check out {base}: {r.stderr.strip()}")
        shutil.copy(test_file, work / "tests" / test_file.name)
        env = dict(os.environ, PYTHONPATH=str(work / "src"), PYTHONDONTWRITEBYTECODE="1")
        # Mutants are judged by the graded tests (fail_to_pass.json), the same ones Harbor rewards.
        f2p_path = task_dir / "tests" / "fail_to_pass.json"
        f2p = json.loads(f2p_path.read_text(encoding="utf-8")) if f2p_path.exists() else []
        graded = [_node_path(t) for t in f2p] or [f"tests/{test_file.name}"]
        pytest_base = [python, "-m", "pytest", "-q", "-p", "no:cacheprovider"]
        pytest_cmd = pytest_base + ["-x"] + graded

        def reset() -> None:
            run(["git", "checkout", "-q", "--", "."], cwd=work)
            run(["git", "clean", "-fdq", "-e", f"tests/{test_file.name}"], cwd=work)

        def apply(text: str) -> bool:
            p = work_root / "candidate.patch"
            p.write_text(text, encoding="utf-8")
            return run(["git", "apply", str(p)], cwd=work).returncode == 0

        if not apply(patch_text):
            raise RuntimeError(f"{name}: reference solution.patch does not apply")
        # Every test in the feature file should pass with the reference. A failing one means the
        # behaviour it covers is not graded (it cannot be in fail_to_pass.json).
        full = run(pytest_base + ["-rf", f"tests/{test_file.name}"], cwd=work, env=env)
        reference_failing = sorted({
            ln.split()[1].split(" - ")[0] for ln in full.stdout.splitlines() if ln.startswith("FAILED ")
        })
        ref = run(pytest_cmd, cwd=work, env=env)
        if ref.returncode != 0:
            raise RuntimeError(f"{name}: graded feature tests fail with the reference patch:\n{ref.stdout[-800:]}")

        results = []
        for mutant in make_mutants(patch_text, limit):
            reset()
            if not apply(mutant["patch"]):
                continue
            try:
                for f in changed_py_files(mutant["patch"]):
                    py_compile.compile(str(work / f), doraise=True)
            except py_compile.PyCompileError:
                continue  # not a valid mutant
            try:
                res = run(pytest_cmd, cwd=work, env=env, timeout=120)
                caught = res.returncode != 0
                detail = next(
                    (ln for ln in res.stdout.splitlines() if ln.startswith(("FAILED", "ERROR"))),
                    "all feature tests passed" if not caught else res.stdout.strip().splitlines()[-1:][0] if res.stdout.strip() else "",
                )
            except subprocess.TimeoutExpired:
                caught, detail = True, "timed out (treated as caught)"
            results.append({k: v for k, v in mutant.items() if k != "patch"} | {"caught": caught, "detail": detail})
            print(f"  [{name}] mutant {mutant['id']:>2} {mutant['operator']:<14} {'caught' if caught else 'SURVIVED'}")

        caught_n = sum(m["caught"] for m in results)
        return {
            "feature_id": name,
            "base_commit": base,
            "feature_test_file": test_file.name,
            "graded_tests": len(graded),
            "reference_failing_feature_tests": reference_failing,
            "total": len(results),
            "caught": caught_n,
            "survived": len(results) - caught_n,
            "score": round(caught_n / len(results), 3) if results else None,
            "mutants": results,
        }
    finally:
        shutil.rmtree(work_root, ignore_errors=True)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", required=True, help="Local clone of the target repository (e.g. ~/click).")
    ap.add_argument("--tasks", default="tasks", help="Folder with generated task packages.")
    ap.add_argument("--evidence", default="evidence", help="Where reports are written.")
    ap.add_argument("--max-mutants", type=int, default=10, help="Mutants per task (default 10).")
    args = ap.parse_args()

    repo = Path(os.path.expanduser(args.repo)).resolve()
    tasks = sorted(p.parent for p in Path(args.tasks).glob("*/task.toml"))
    if not tasks:
        print(f"No task folders found in {args.tasks}.", file=sys.stderr)
        return 1
    try:
        import pytest  # noqa: F401
    except ImportError:
        print("pytest is not installed for this Python. Run with the click venv: ~/click/.venv/bin/python", file=sys.stderr)
        return 1

    evidence = Path(args.evidence)
    rows = []
    for task_dir in tasks:
        print(f"== {task_dir.name}")
        try:
            report = mutate_task(task_dir, repo, args.max_mutants, sys.executable)
        except Exception as exc:  # report and continue with the next task
            print(f"  skipped: {exc}", file=sys.stderr)
            rows.append((task_dir.name, None, None, f"skipped: {str(exc).splitlines()[0]}"))
            continue
        out = evidence / task_dir.name
        out.mkdir(parents=True, exist_ok=True)
        (out / "mutation_report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        failing = report["reference_failing_feature_tests"]
        rows.append((task_dir.name, report["caught"], report["total"],
                     f"{len(failing)} ({', '.join(t.split('::')[-1] for t in failing)})" if failing else ""))

    lines = ["# Mutation testing", "", "Small faults injected into each reference solution; a mutant is caught when a feature test fails.", "",
             "| Task | Caught | Total | Score | Reference fails feature tests |", "|---|---|---|---|---|"]
    for name, caught, total, note in rows:
        if total:
            lines.append(f"| {name} | {caught} | {total} | {caught / total:.0%} | {note or 'none'} |")
        else:
            lines.append(f"| {name} | - | - | - | {note or 'no valid mutants'} |")
    caught_all = sum(r[1] or 0 for r in rows)
    total_all = sum(r[2] or 0 for r in rows)
    if total_all:
        lines += ["", f"Overall: {caught_all} of {total_all} mutants caught ({caught_all / total_all:.0%})."]
    evidence.mkdir(parents=True, exist_ok=True)
    (evidence / "mutation_summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
