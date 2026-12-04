from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys
import tomllib

from adapters.click_adapter import CLICK_BASE_COMMIT
import scaffolder


def test_scaffold_task_emits_exact_harbor_025_layout(tmp_path: Path):
    base_repo = tmp_path / "click_repo"
    (base_repo / "src" / "click").mkdir(parents=True)
    (base_repo / "src" / "click" / "core.py").write_text("VALUE = 1\n", encoding="utf-8")
    (base_repo / "tests").mkdir(parents=True)
    (base_repo / "tests" / "test_core.py").write_text(
        "def test_existing_behavior():\n    assert True\n",
        encoding="utf-8",
    )

    spec = {
        "feature_id": "mutually_exclusive_option_groups",
        "title": "Mutually Exclusive Option Groups",
        "context": "Add support for mutually exclusive option groups in Click commands.",
        "varies_axis": "option-constraints",
        "requirements": ["Raise click.UsageError when two options in the same exclusive group are provided."],
        "acceptance_criteria": ["Single option succeeds; two options in group fail with exit code 2."],
        "public_api_signatures": ["click.option(..., cls=..., group: str | None = None)"],
        "regression_risk_notes": "Preserve existing click.Option defaults when no group is specified.",
    }

    task_dir = scaffolder.scaffold_task(
        spec=spec,
        commit_sha=CLICK_BASE_COMMIT,
        base_repo_dir=base_repo,
        out_dir=tmp_path / "out",
        reference_files={"src/click/core.py": "VALUE = 2\n"},
        feature_test_code="def test_exclusive_group_conflict():\n    assert True\n",
    )

    actual_files = sorted(
        p.relative_to(task_dir).as_posix() for p in task_dir.rglob("*") if p.is_file()
    )
    expected_files = sorted([
        "instruction.md",
        "task.toml",
        "environment/Dockerfile",
        "solution/solve.sh",
        "solution/solution.patch",
        "tests/test.sh",
        "tests/test_feature_mutually_exclusive_option_groups.py",
        "tests/fail_to_pass.json",
        "tests/pass_to_pass.json",
        "tests/compute_reward.py",
    ])
    assert actual_files == expected_files

    # instruction.md must omit internal Feature ID and Variation Axis lines
    instr = (task_dir / "instruction.md").read_text(encoding="utf-8")
    assert "Feature ID" not in instr
    assert "Variation Axis" not in instr
    assert "# Mutually Exclusive Option Groups" in instr
    assert "## Context" in instr
    assert "## Requirements" in instr
    assert "## Acceptance Criteria" in instr
    assert "## Public API Signatures" in instr
    assert "## Regression Notes" in instr

    # task.toml schema check
    toml_data = tomllib.loads((task_dir / "task.toml").read_text(encoding="utf-8"))
    assert toml_data["version"] == "1.0"
    meta = toml_data["metadata"]
    assert meta["repo_name"] == "pallets/click"
    assert meta["repo_url"] == "https://github.com/pallets/click"
    assert meta["base_commit"] == CLICK_BASE_COMMIT
    assert len(meta["base_commit"]) == 40
    assert meta["license"] == "BSD-3-Clause"
    assert meta["language"] == "python"
    assert meta["test_command"] == "pytest"
    assert meta["feature_id"] == "mutually_exclusive_option_groups"
    assert meta["variation_axis"] == "option-constraints"
    assert toml_data["verifier"]["reward_path"] == "/logs/verifier/reward.txt"
    assert toml_data["verifier"]["timeout_sec"] == 120
    assert toml_data["agent"]["timeout_sec"] == 300

    # Dockerfile clones repo at pinned commit (never COPY repo/)
    dockerfile = (task_dir / "environment" / "Dockerfile").read_text(encoding="utf-8")
    assert "FROM python:3.12-slim" in dockerfile
    assert f"git clone https://github.com/pallets/click.git /app && git checkout {CLICK_BASE_COMMIT}" in dockerfile
    assert "pip install --no-cache-dir -e . pytest" in dockerfile
    assert "COPY repo/" not in dockerfile

    # solve.sh only applies /solution/solution.patch
    solve_sh = (task_dir / "solution" / "solve.sh").read_text(encoding="utf-8")
    assert "cd /app && git apply /solution/solution.patch" in solve_sh
    patch = (task_dir / "solution" / "solution.patch").read_text(encoding="utf-8")
    assert "diff --git a/src/click/core.py b/src/click/core.py" in patch
    assert "-VALUE = 1" in patch
    assert "+VALUE = 2" in patch

    # fail_to_pass.json and pass_to_pass.json
    f2p = json.loads((task_dir / "tests" / "fail_to_pass.json").read_text(encoding="utf-8"))
    p2p = json.loads((task_dir / "tests" / "pass_to_pass.json").read_text(encoding="utf-8"))
    assert f2p == ["tests/test_feature_mutually_exclusive_option_groups.py::test_exclusive_group_conflict"]
    assert p2p == ["tests/test_core.py::test_existing_behavior"]


def test_solution_patch_applies_cleanly_with_git_apply(tmp_path: Path):
    repo = tmp_path / "git_click"
    (repo / "src" / "click").mkdir(parents=True)
    (repo / "src" / "click" / "core.py").write_text("DEFAULT_WIDTH = 80\n", encoding="utf-8")
    subprocess.run(["git", "init", "-q", str(repo)], check=True)
    subprocess.run(["git", "-C", str(repo), "config", "user.email", "ci@example.com"], check=True)
    subprocess.run(["git", "-C", str(repo), "config", "user.name", "CI"], check=True)
    subprocess.run(["git", "-C", str(repo), "add", "."], check=True)
    subprocess.run(["git", "-C", str(repo), "commit", "-q", "-m", "base"], check=True)
    head = subprocess.run(
        ["git", "-C", str(repo), "rev-parse", "HEAD"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()

    task_dir = scaffolder.scaffold_task(
        spec={"feature_id": "custom_width", "title": "Custom Width", "varies_axis": "formatting"},
        commit_sha=head,
        base_repo_dir=repo,
        out_dir=tmp_path / "out",
        reference_files={"src/click/core.py": "DEFAULT_WIDTH = 100\n"},
        feature_test_code="def test_width():\n    assert True\n",
    )

    patch_path = task_dir / "solution" / "solution.patch"
    apply_proc = subprocess.run(
        ["git", "-C", str(repo), "apply", str(patch_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert apply_proc.returncode == 0, apply_proc.stderr
    assert (repo / "src" / "click" / "core.py").read_text(encoding="utf-8") == "DEFAULT_WIDTH = 100\n"


def test_compute_reward_script_writes_binary_reward(tmp_path: Path):
    task_dir = scaffolder.scaffold_task(
        spec={"feature_id": "reward_check", "title": "Reward Check", "varies_axis": "reward-test"},
        commit_sha=CLICK_BASE_COMMIT,
        base_repo_dir=tmp_path,
        out_dir=tmp_path / "out",
        reference_files={},
        feature_test_code="def test_new_feature():\n    assert True\n",
        pass_to_pass=["tests/test_basic.py::test_existing"],
    )

    junit_pass = tmp_path / "pass.xml"
    junit_pass.write_text(
        '<testsuite tests="2">'
        '<testcase classname="tests.test_feature_reward_check" name="test_new_feature"/>'
        '<testcase classname="tests.test_basic" name="test_existing"/>'
        "</testsuite>\n",
        encoding="utf-8",
    )
    reward_out = tmp_path / "reward.txt"
    proc_ok = subprocess.run(
        [
            sys.executable,
            str(task_dir / "tests" / "compute_reward.py"),
            str(junit_pass),
            str(task_dir / "tests" / "fail_to_pass.json"),
            str(task_dir / "tests" / "pass_to_pass.json"),
            str(reward_out),
        ],
        check=False,
    )
    assert proc_ok.returncode == 0
    assert reward_out.read_text(encoding="utf-8").strip() == "1"

    junit_fail = tmp_path / "fail.xml"
    junit_fail.write_text(
        '<testsuite tests="2">'
        '<testcase classname="tests.test_feature_reward_check" name="test_new_feature"><failure message="boom"/></testcase>'
        '<testcase classname="tests.test_basic" name="test_existing"/>'
        "</testsuite>\n",
        encoding="utf-8",
    )
    proc_fail = subprocess.run(
        [
            sys.executable,
            str(task_dir / "tests" / "compute_reward.py"),
            str(junit_fail),
            str(task_dir / "tests" / "fail_to_pass.json"),
            str(task_dir / "tests" / "pass_to_pass.json"),
            str(reward_out),
        ],
        check=False,
    )
    assert proc_fail.returncode == 1
    assert reward_out.read_text(encoding="utf-8").strip() == "0"
