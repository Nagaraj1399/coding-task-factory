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

    real_f2p = ["tests.test_feature_mutually_exclusive_option_groups::test_exclusive_group_conflict"]
    real_p2p = ["tests.test_options::test_flag[True]", "tests.test_core::test_existing_behavior"]

    task_dir = scaffolder.scaffold_task(
        spec=spec,
        commit_sha=CLICK_BASE_COMMIT,
        base_repo_dir=base_repo,
        out_dir=tmp_path / "out",
        reference_files={"src/click/core.py": "VALUE = 2\n"},
        feature_test_code="def test_exclusive_group_conflict():\n    assert True\n",
        fail_to_pass=real_f2p,
        pass_to_pass=real_p2p,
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

    # task.toml Harbor 0.25 schema_version = "1.4" check
    toml_data = tomllib.loads((task_dir / "task.toml").read_text(encoding="utf-8"))
    assert toml_data["schema_version"] == "1.4"
    assert "version" not in toml_data

    task_section = toml_data["task"]
    assert task_section["name"] == "innodata-ctf/click-mutually-exclusive-option-groups"
    assert task_section["version"] == "1.0.0"
    assert task_section["description"] == "Mutually Exclusive Option Groups"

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

    verifier = toml_data["verifier"]
    assert "reward_path" not in verifier
    assert verifier["timeout_sec"] == 300
    assert verifier["environment_mode"] == "shared"

    assert toml_data["agent"]["timeout_sec"] == 300
    assert toml_data["environment"]["build_timeout_sec"] == 900

    # Dockerfile clones repo at pinned commit and pins pytest==9.2.0
    dockerfile = (task_dir / "environment" / "Dockerfile").read_text(encoding="utf-8")
    assert "FROM python:3.12-slim" in dockerfile
    assert f"git clone https://github.com/pallets/click.git /app && git checkout {CLICK_BASE_COMMIT}" in dockerfile
    assert "RUN pip install --no-cache-dir -e . pytest==9.2.0" in dockerfile
    assert "COPY repo/" not in dockerfile

    # solve.sh only applies /solution/solution.patch
    solve_sh = (task_dir / "solution" / "solve.sh").read_text(encoding="utf-8")
    assert "cd /app && git apply /solution/solution.patch" in solve_sh
    patch = (task_dir / "solution" / "solution.patch").read_text(encoding="utf-8")
    assert "diff --git a/src/click/core.py b/src/click/core.py" in patch
    assert "-VALUE = 1" in patch
    assert "+VALUE = 2" in patch

    # fail_to_pass.json and pass_to_pass.json preserve real "<classname>::<name>" lists
    f2p = json.loads((task_dir / "tests" / "fail_to_pass.json").read_text(encoding="utf-8"))
    p2p = json.loads((task_dir / "tests" / "pass_to_pass.json").read_text(encoding="utf-8"))
    assert f2p == real_f2p
    assert p2p == real_p2p


def test_scaffolder_does_not_ast_parse_pass_to_pass_or_fail_to_pass(tmp_path: Path):
    base_repo = tmp_path / "click_repo"
    (base_repo / "tests").mkdir(parents=True)
    (base_repo / "tests" / "test_options.py").write_text("def test_should_not_be_ast_parsed(): pass\n", encoding="utf-8")

    task_dir = scaffolder.scaffold_task(
        spec={"feature_id": "no_ast", "title": "No AST Fallback", "varies_axis": "test-discovery"},
        commit_sha=CLICK_BASE_COMMIT,
        base_repo_dir=base_repo,
        out_dir=tmp_path / "out",
        reference_files={},
        feature_test_code="def test_feat(): assert True\n",
    )
    assert json.loads((task_dir / "tests" / "pass_to_pass.json").read_text(encoding="utf-8")) == []
    assert json.loads((task_dir / "tests" / "fail_to_pass.json").read_text(encoding="utf-8")) == []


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


def _run_compute_reward(task_dir: Path, junit_xml_text: str, out_file: Path) -> tuple[int, str]:
    xml_path = out_file.parent / f"{out_file.stem}.xml"
    xml_path.write_text(junit_xml_text, encoding="utf-8")
    proc = subprocess.run(
        [
            sys.executable,
            str(task_dir / "tests" / "compute_reward.py"),
            str(xml_path),
            str(task_dir / "tests" / "fail_to_pass.json"),
            str(task_dir / "tests" / "pass_to_pass.json"),
            str(out_file),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    return proc.returncode, out_file.read_text(encoding="utf-8").strip()


def test_compute_reward_with_skipped_and_xfailed_tests_still_returns_one(tmp_path: Path):
    task_dir = scaffolder.scaffold_task(
        spec={"feature_id": "skip_neutral", "title": "Skip Neutral", "varies_axis": "reward-skip"},
        commit_sha=CLICK_BASE_COMMIT,
        base_repo_dir=tmp_path,
        out_dir=tmp_path / "out",
        reference_files={},
        feature_test_code="",
        fail_to_pass=[
            "tests.test_feature_skip_neutral::test_one",
            "tests.test_feature_skip_neutral::test_two[True]",
        ],
        pass_to_pass=[
            "tests.test_options::test_flag[True]",
            "tests.test_basic::test_existing",
        ],
    )

    junit_xml = (
        '<testsuite tests="6">'
        '<testcase classname="tests.test_feature_skip_neutral" name="test_one"/>'
        '<testcase classname="tests.test_feature_skip_neutral" name="test_two[True]"/>'
        '<testcase classname="tests.test_options" name="test_flag[True]"/>'
        '<testcase classname="tests.test_basic" name="test_existing"/>'
        '<testcase classname="tests.test_windows" name="test_win_only"><skipped type="pytest.skip" message="win32 only"/></testcase>'
        '<testcase classname="tests.test_edge" name="test_known_xfail"><skipped type="pytest.xfail" message="expected fail"/></testcase>'
        '<testcase classname="tests.test_unlisted" name="test_extra_noise"><failure message="untracked"/></testcase>'
        "</testsuite>\n"
    )
    code, reward_str = _run_compute_reward(task_dir, junit_xml, tmp_path / "reward_skip.txt")
    assert code == 0
    assert reward_str == "1.0"


def test_compute_reward_partial_score_two_of_four_returns_half_and_exits_zero(tmp_path: Path):
    task_dir = scaffolder.scaffold_task(
        spec={"feature_id": "partial_case", "title": "Partial Case", "varies_axis": "reward-partial"},
        commit_sha=CLICK_BASE_COMMIT,
        base_repo_dir=tmp_path,
        out_dir=tmp_path / "out",
        reference_files={},
        feature_test_code="",
        fail_to_pass=[
            "tests.test_feature_partial_case::test_a",
            "tests.test_feature_partial_case::test_b",
            "tests.test_feature_partial_case::test_c",
            "tests.test_feature_partial_case::test_d",
        ],
        pass_to_pass=["tests.test_options::test_flag[True]"],
    )

    junit_xml = (
        '<testsuite tests="5">'
        '<testcase classname="tests.test_feature_partial_case" name="test_a"/>'
        '<testcase classname="tests.test_feature_partial_case" name="test_b"/>'
        '<testcase classname="tests.test_feature_partial_case" name="test_c"><failure message="nope"/></testcase>'
        '<testcase classname="tests.test_feature_partial_case" name="test_d"><error message="err"/></testcase>'
        '<testcase classname="tests.test_options" name="test_flag[True]"/>'
        "</testsuite>\n"
    )
    code, reward_str = _run_compute_reward(task_dir, junit_xml, tmp_path / "reward_partial.txt")
    assert code == 0
    assert reward_str == "0.5"


def test_compute_reward_regression_failure_returns_zero_and_exits_zero(tmp_path: Path):
    task_dir = scaffolder.scaffold_task(
        spec={"feature_id": "reg_fail", "title": "Regression Fail", "varies_axis": "reward-reg"},
        commit_sha=CLICK_BASE_COMMIT,
        base_repo_dir=tmp_path,
        out_dir=tmp_path / "out",
        reference_files={},
        feature_test_code="",
        fail_to_pass=["tests.test_feature_reg_fail::test_ok"],
        pass_to_pass=[
            "tests.test_options::test_flag[True]",
            "tests.test_options::test_flag[False]",
        ],
    )

    junit_xml = (
        '<testsuite tests="3">'
        '<testcase classname="tests.test_feature_reg_fail" name="test_ok"/>'
        '<testcase classname="tests.test_options" name="test_flag[True]"/>'
        '<testcase classname="tests.test_options" name="test_flag[False]"><failure message="regression"/></testcase>'
        "</testsuite>\n"
    )
    code, reward_str = _run_compute_reward(task_dir, junit_xml, tmp_path / "reward_reg.txt")
    assert code == 0
    assert reward_str == "0.0"


def test_compute_reward_requires_exact_classname_and_name_match(tmp_path: Path):
    task_dir = scaffolder.scaffold_task(
        spec={"feature_id": "exact_match", "title": "Exact Match", "varies_axis": "reward-exact"},
        commit_sha=CLICK_BASE_COMMIT,
        base_repo_dir=tmp_path,
        out_dir=tmp_path / "out",
        reference_files={},
        feature_test_code="",
        fail_to_pass=["tests.test_feature_exact_match::test_flag[True]"],
        pass_to_pass=[],
    )

    # Same bare function name under a different classname or different param must NOT match
    junit_xml = (
        '<testsuite tests="2">'
        '<testcase classname="tests.test_other" name="test_flag[True]"/>'
        '<testcase classname="tests.test_feature_exact_match" name="test_flag[False]"/>'
        "</testsuite>\n"
    )
    code, reward_str = _run_compute_reward(task_dir, junit_xml, tmp_path / "reward_exact.txt")
    assert code == 0
    assert reward_str == "0.0"


def test_inside_refuses_paths_outside_root(tmp_path):
    import pytest
    import scaffolder
    assert scaffolder._inside(tmp_path, "src/a.py") == (tmp_path / "src/a.py").resolve()
    with pytest.raises(ValueError):
        scaffolder._inside(tmp_path, "../escape.py")
