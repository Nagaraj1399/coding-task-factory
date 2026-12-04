from __future__ import annotations

import ast
import difflib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

from ictf_config import (
    DEFAULT_BASE_COMMIT,
    DEFAULT_LANGUAGE,
    DEFAULT_LICENSE,
    DEFAULT_REPO_URL,
    DEFAULT_TEST_COMMAND,
    validate_base_commit,
)

COMPUTE_REWARD_SCRIPT = '''#!/usr/bin/env python3
"""Compute Harbor 0.25.x binary reward from pytest JUnit XML results (offline, stdlib-only)."""
from __future__ import annotations

import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET


def _load_node_ids(path: Path) -> list[str]:
    if not path.is_file():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    return [str(x) for x in data] if isinstance(data, list) else []


def _parse_junit(xml_path: Path) -> tuple[set[str], set[str]]:
    """Return (passed_test_names, failed_test_names) from a pytest JUnit XML report."""
    passed: set[str] = set()
    failed: set[str] = set()
    if not xml_path.is_file():
        return passed, failed

    tree = ET.parse(xml_path)
    root = tree.getroot()
    for tc in root.iter("testcase"):
        name = tc.attrib.get("name", "")
        classname = tc.attrib.get("classname", "")
        short_name = name.split("[")[0]
        full_keys = {name, short_name}
        if classname:
            file_part = classname.replace(".", "/") + ".py"
            full_keys.add(f"{file_part}::{name}")
            full_keys.add(f"{file_part}::{short_name}")

        has_failure = (
            tc.find("failure") is not None
            or tc.find("error") is not None
            or tc.find("skipped") is not None
        )
        if has_failure:
            failed.update(full_keys)
        else:
            passed.update(full_keys)
    return passed, failed


def _node_passed(node_id: str, passed: set[str], failed: set[str]) -> bool:
    test_func = node_id.split("::")[-1]
    if node_id in failed or test_func in failed:
        return False
    return node_id in passed or test_func in passed


def compute_reward(
    junit_xml: Path,
    fail_to_pass_json: Path,
    pass_to_pass_json: Path,
    reward_path: Path,
) -> int:
    passed, failed = _parse_junit(junit_xml)
    f2p = _load_node_ids(fail_to_pass_json)
    p2p = _load_node_ids(pass_to_pass_json)

    all_f2p_ok = bool(f2p) and all(_node_passed(nid, passed, failed) for nid in f2p)
    all_p2p_ok = all(_node_passed(nid, passed, failed) for nid in p2p)
    no_other_failures = len(failed) == 0

    reward = 1 if (all_f2p_ok and all_p2p_ok and no_other_failures) else 0
    reward_path.parent.mkdir(parents=True, exist_ok=True)
    reward_path.write_text(f"{reward}\\n", encoding="utf-8")
    return reward


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    junit_xml = Path(args[0]) if len(args) > 0 else Path("/tmp/pytest-results.xml")
    f2p_path = Path(args[1]) if len(args) > 1 else Path("/tests/fail_to_pass.json")
    p2p_path = Path(args[2]) if len(args) > 2 else Path("/tests/pass_to_pass.json")
    reward_path = Path(args[3]) if len(args) > 3 else Path("/logs/verifier/reward.txt")

    reward = compute_reward(junit_xml, f2p_path, p2p_path, reward_path)
    return 0 if reward == 1 else 1


if __name__ == "__main__":
    raise SystemExit(main())
'''


def _toml_escape(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")


def _extract_test_node_ids(feature_test_code: str, rel_test_path: str) -> list[str]:
    node_ids: list[str] = []
    try:
        tree = ast.parse(feature_test_code)
    except SyntaxError:
        return [rel_test_path]

    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith("test_"):
            node_ids.append(f"{rel_test_path}::{node.name}")
        elif isinstance(node, ast.ClassDef) and node.name.startswith("Test"):
            for child in node.body:
                if isinstance(child, (ast.FunctionDef, ast.AsyncFunctionDef)) and child.name.startswith("test_"):
                    node_ids.append(f"{rel_test_path}::{node.name}::{child.name}")
    return node_ids or [rel_test_path]


def _discover_pass_to_pass(base_repo_dir: Path, test_dir: str = "tests") -> list[str]:
    tests_root = base_repo_dir / test_dir
    if not tests_root.is_dir():
        return []
    node_ids: list[str] = []
    for test_file in sorted(tests_root.rglob("test_*.py")):
        rel = test_file.relative_to(base_repo_dir).as_posix()
        try:
            content = test_file.read_text(encoding="utf-8")
        except OSError:
            continue
        node_ids.extend(_extract_test_node_ids(content, rel))
    return node_ids


def _git_clone_url(repo_url: str) -> str:
    cleaned = repo_url.strip().rstrip("/")
    return cleaned if cleaned.endswith(".git") else f"{cleaned}.git"


def _derive_repo_name(repo_url: str, fallback: str = "pallets/click") -> str:
    cleaned = repo_url.strip().rstrip("/")
    if cleaned.endswith(".git"):
        cleaned = cleaned[:-4]
    parts = cleaned.split("/")
    if len(parts) >= 2 and parts[-2] and parts[-1]:
        return f"{parts[-2]}/{parts[-1]}"
    return fallback


def _build_git_unified_diff(
    base_repo_dir: Path,
    commit_sha: str,
    reference_files: dict[str, str],
) -> str:
    """Produce a unified diff against base_commit via `git diff`, with stdlib fallback."""
    if not reference_files:
        return ""

    # Primary path: use `git diff` inside an isolated temporary clone/worktree so we never
    # mutate the user's local checkout.
    if (base_repo_dir / ".git").exists():
        with tempfile.TemporaryDirectory(prefix="ictf_patch_") as tmp:
            work_dir = Path(tmp) / "repo"
            clone_proc = subprocess.run(
                ["git", "clone", "--quiet", str(base_repo_dir), str(work_dir)],
                capture_output=True,
                text=True,
                timeout=30,
                check=False,
            )
            if clone_proc.returncode == 0:
                subprocess.run(
                    ["git", "-C", str(work_dir), "checkout", "--quiet", commit_sha],
                    capture_output=True,
                    text=True,
                    timeout=15,
                    check=False,
                )
                created_files: list[str] = []
                for rel_path, new_content in sorted(reference_files.items()):
                    dest = work_dir / rel_path
                    if not dest.exists():
                        created_files.append(rel_path)
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_text(new_content, encoding="utf-8")

                if created_files:
                    subprocess.run(
                        ["git", "-C", str(work_dir), "add", "-N", "--", *created_files],
                        capture_output=True,
                        text=True,
                        timeout=15,
                        check=False,
                    )

                diff_proc = subprocess.run(
                    ["git", "-C", str(work_dir), "diff", "--no-ext-diff", "--binary"],
                    capture_output=True,
                    text=True,
                    timeout=20,
                    check=False,
                )
                if diff_proc.returncode == 0 and diff_proc.stdout.strip():
                    return diff_proc.stdout

    # Fallback path: construct git-compatible unified diff using difflib when base_repo_dir
    # is not a git repo (e.g., offline unit tests or synthetic directory).
    chunks: list[str] = []
    for rel_path, new_content in sorted(reference_files.items()):
        orig_file = base_repo_dir / rel_path
        existed = orig_file.is_file()
        old_lines = (
            orig_file.read_text(encoding="utf-8").splitlines(keepends=True) if existed else []
        )
        new_lines = new_content.splitlines(keepends=True)
        if new_lines and not new_lines[-1].endswith("\n"):
            new_lines[-1] += "\n"
        if old_lines and not old_lines[-1].endswith("\n"):
            old_lines[-1] += "\n"

        from_file = f"a/{rel_path}" if existed else "/dev/null"
        to_file = f"b/{rel_path}"
        diff_lines = list(
            difflib.unified_diff(
                old_lines,
                new_lines,
                fromfile=from_file,
                tofile=to_file,
                n=3,
            )
        )
        if diff_lines:
            header = [f"diff --git a/{rel_path} b/{rel_path}\n"]
            if not existed:
                header.append("new file mode 100644\n")
            chunks.append("".join(header + diff_lines))
    return "".join(chunks)


def _render_instruction_md(spec: dict, human_corrections: list[str] | None = None) -> str:
    """Render instruction.md (the ONLY file seen by the evaluated AI).

    Internal pipeline fields (Feature ID, Variation Axis) are intentionally omitted.
    """
    title = str(spec.get("title") or spec.get("feature_id") or "Feature Task").strip()
    context = str(
        spec.get("context")
        or (
            "Implement the requested feature in the target Python codebase while preserving "
            "all existing public APIs, CLI behavior, and regression tests."
        )
    ).strip()

    reqs = "\n".join(f"- {r}" for r in spec.get("requirements", [])) or "- Implement the specified feature."
    acs = "\n".join(f"- {a}" for a in spec.get("acceptance_criteria", [])) or "- All new feature and regression tests pass."

    api_sigs = spec.get("public_api_signatures") or []
    if isinstance(api_sigs, str):
        api_block = api_sigs.strip()
    elif api_sigs:
        api_block = "\n".join(f"- `{sig}`" for sig in api_sigs)
    else:
        api_block = "- Preserve all existing public exports and follow the exact parameter/function names listed in Requirements."

    regression_notes = str(
        spec.get("regression_risk_notes")
        or "Do not break existing command parsing, help formatting, option handling, or existing pytest suites."
    ).strip()

    sections = [
        f"# {title}",
        f"## Context\n{context}",
        f"## Requirements\n{reqs}",
        f"## Acceptance Criteria\n{acs}",
        f"## Public API Signatures\n{api_block}",
        f"## Regression Notes\n{regression_notes}",
    ]

    if human_corrections:
        corrections_list = "\n".join(f"- {c}" for c in human_corrections)
        sections.append(f"## Additional Clarifications\n{corrections_list}")

    return "\n\n".join(sections) + "\n"


def scaffold_task(
    spec: dict,
    commit_sha: str,
    base_repo_dir: str | Path,
    out_dir: str | Path,
    reference_files: dict[str, str],
    feature_test_code: str,
    human_corrections: list[str] | None = None,
    *,
    repo_name: str | None = None,
    repo_url: str = DEFAULT_REPO_URL,
    license_name: str = DEFAULT_LICENSE,
    language: str = DEFAULT_LANGUAGE,
    test_command: str = DEFAULT_TEST_COMMAND,
    test_dir: str = "tests",
    pass_to_pass: list[str] | None = None,
    solution_patch: str | None = None,
    verifier_timeout_sec: int = 120,
    agent_timeout_sec: int = 300,
) -> Path:
    """Write a complete Harbor 0.25.x task folder with the exact required 10-file layout."""
    feature_id = spec["feature_id"]
    validated_commit = validate_base_commit(commit_sha if commit_sha != "HEAD" else DEFAULT_BASE_COMMIT)
    resolved_repo_name = repo_name or _derive_repo_name(repo_url)

    task_dir = Path(out_dir) / feature_id
    if task_dir.exists():
        shutil.rmtree(task_dir)

    env_dir = task_dir / "environment"
    sol_dir = task_dir / "solution"
    tests_dir = task_dir / "tests"

    env_dir.mkdir(parents=True, exist_ok=True)
    sol_dir.mkdir(parents=True, exist_ok=True)
    tests_dir.mkdir(parents=True, exist_ok=True)

    # 1. instruction.md (no Feature ID or Variation Axis)
    (task_dir / "instruction.md").write_text(
        _render_instruction_md(spec, human_corrections=human_corrections),
        encoding="utf-8",
    )

    # 2. task.toml
    variation_axis = str(spec.get("varies_axis", ""))
    (task_dir / "task.toml").write_text(
        f'version = "1.0"\n\n'
        f"[metadata]\n"
        f'repo_name = "{_toml_escape(resolved_repo_name)}"\n'
        f'repo_url = "{_toml_escape(repo_url)}"\n'
        f'base_commit = "{validated_commit}"\n'
        f'license = "{_toml_escape(license_name)}"\n'
        f'language = "{_toml_escape(language)}"\n'
        f'test_command = "{_toml_escape(test_command)}"\n'
        f'feature_id = "{_toml_escape(feature_id)}"\n'
        f'variation_axis = "{_toml_escape(variation_axis)}"\n\n'
        f"[verifier]\n"
        f"timeout_sec = {int(verifier_timeout_sec)}\n"
        f'reward_path = "/logs/verifier/reward.txt"\n\n'
        f"[agent]\n"
        f"timeout_sec = {int(agent_timeout_sec)}\n",
        encoding="utf-8",
    )

    # 3. environment/Dockerfile (clones repo at recorded commit; never copies a local folder)
    clone_url = _git_clone_url(repo_url)
    (env_dir / "Dockerfile").write_text(
        "FROM python:3.12-slim\n"
        "RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*\n"
        "WORKDIR /app\n"
        f"RUN git clone {clone_url} /app && git checkout {validated_commit}\n"
        "RUN pip install --no-cache-dir -e . pytest\n",
        encoding="utf-8",
    )

    # 4. solution/solution.patch (unified diff against base_commit)
    base_repo = Path(base_repo_dir)
    patch_content = (
        solution_patch
        if solution_patch is not None
        else _build_git_unified_diff(base_repo, validated_commit, reference_files)
    )
    (sol_dir / "solution.patch").write_text(patch_content, encoding="utf-8")

    # 5. solution/solve.sh (only applies /solution/solution.patch)
    solve_sh_path = sol_dir / "solve.sh"
    solve_sh_path.write_text(
        "#!/usr/bin/env bash\n"
        "set -euo pipefail\n"
        "cd /app && git apply /solution/solution.patch\n",
        encoding="utf-8",
    )
    solve_sh_path.chmod(0o755)

    # 6. tests/test_feature_<feature_id>.py
    feature_test_filename = f"test_feature_{feature_id}.py"
    (tests_dir / feature_test_filename).write_text(feature_test_code, encoding="utf-8")

    # 7. tests/fail_to_pass.json
    rel_feature_test = f"{test_dir.strip('/')}/{feature_test_filename}"
    fail_to_pass_ids = _extract_test_node_ids(feature_test_code, rel_feature_test)
    (tests_dir / "fail_to_pass.json").write_text(
        json.dumps(fail_to_pass_ids, indent=2) + "\n",
        encoding="utf-8",
    )

    # 8. tests/pass_to_pass.json
    p2p_ids = (
        list(pass_to_pass)
        if pass_to_pass is not None
        else _discover_pass_to_pass(base_repo, test_dir=test_dir)
    )
    (tests_dir / "pass_to_pass.json").write_text(
        json.dumps(p2p_ids, indent=2) + "\n",
        encoding="utf-8",
    )

    # 9. tests/compute_reward.py
    compute_reward_path = tests_dir / "compute_reward.py"
    compute_reward_path.write_text(COMPUTE_REWARD_SCRIPT, encoding="utf-8")
    compute_reward_path.chmod(0o755)

    # 10. tests/test.sh (offline pytest + compute_reward.py)
    test_sh_path = tests_dir / "test.sh"
    test_sh_path.write_text(
        "#!/usr/bin/env bash\n"
        "set -euo pipefail\n"
        "mkdir -p /logs/verifier\n"
        f"cp /tests/{feature_test_filename} /app/{rel_feature_test}\n"
        "set +e\n"
        f"{test_command} -q --junitxml=/tmp/pytest-results.xml /app/{test_dir.strip('/')}\n"
        "set -e\n"
        "python3 /tests/compute_reward.py /tmp/pytest-results.xml /tests/fail_to_pass.json /tests/pass_to_pass.json /logs/verifier/reward.txt\n",
        encoding="utf-8",
    )
    test_sh_path.chmod(0o755)

    return task_dir
