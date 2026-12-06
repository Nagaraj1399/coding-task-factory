from __future__ import annotations

from pathlib import Path
import shutil
import subprocess

import validator


def test_parse_reward_handles_floats_and_invalid_nulls():
    assert validator.parse_reward("1.0\n") == 1.0
    assert validator.parse_reward("0.5") == 0.5
    assert validator.parse_reward("0.0") == 0.0
    assert validator.parse_reward("") is None
    assert validator.parse_reward(None) is None
    assert validator.parse_reward("not-a-number") is None
    assert validator.parse_reward("NaN") is None
    assert validator.parse_reward("inf") is None


def test_parse_junit_xml_uses_exact_keys_and_neutral_skips():
    xml = (
        '<testsuite tests="4">'
        '<testcase classname="tests.test_options" name="test_flag[True]"/>'
        '<testcase classname="tests.test_options" name="test_flag[False]"><failure message="bad"/></testcase>'
        '<testcase classname="tests.test_win" name="test_skip"><skipped type="pytest.skip"/></testcase>'
        '<testcase classname="tests.test_err" name="test_boom"><error message="err"/></testcase>'
        "</testsuite>"
    )
    passed, failed = validator.parse_junit_xml(xml)
    assert passed == ["tests.test_options::test_flag[True]"]
    assert failed == [
        "tests.test_options::test_flag[False]",
        "tests.test_err::test_boom",
    ]


def test_compute_verdict_enforces_oracle_1_baseline_0_and_all_p2p_baseline_pass():
    p2p = ["tests.test_options::test_flag[True]", "tests.test_basic::test_ok"]

    ok = validator.compute_verdict(
        oracle_reward=1.0,
        baseline_reward=0.0,
        pass_to_pass=p2p,
        baseline_passed_ids=p2p,
        baseline_failed_ids=["tests.test_feature_x::test_new"],
    )
    assert ok["verified"] is True
    assert ok["task_is_solvable"] is True

    # Missing/null reward (environment crash) -> UNVERIFIED
    crash = validator.compute_verdict(
        oracle_reward=None,
        baseline_reward=0.0,
        pass_to_pass=p2p,
        baseline_passed_ids=p2p,
        baseline_failed_ids=[],
    )
    assert crash["verified"] is False

    # Partial oracle reward (0.5) -> UNVERIFIED
    partial = validator.compute_verdict(
        oracle_reward=0.5,
        baseline_reward=0.0,
        pass_to_pass=p2p,
        baseline_passed_ids=p2p,
        baseline_failed_ids=[],
    )
    assert partial["verified"] is False

    # Baseline reward non-zero -> UNVERIFIED
    leaky = validator.compute_verdict(
        oracle_reward=1.0,
        baseline_reward=0.5,
        pass_to_pass=p2p,
        baseline_passed_ids=p2p,
        baseline_failed_ids=[],
    )
    assert leaky["verified"] is False

    # Missing a pass_to_pass test in baseline run -> UNVERIFIED
    broken_p2p = validator.compute_verdict(
        oracle_reward=1.0,
        baseline_reward=0.0,
        pass_to_pass=p2p,
        baseline_passed_ids=[p2p[0]],
        baseline_failed_ids=[p2p[1]],
    )
    assert broken_p2p["verified"] is False

    # A feature test that fails with the reference solution -> UNVERIFIED, even at oracle 1.0
    dropped = validator.compute_verdict(
        oracle_reward=1.0,
        baseline_reward=0.0,
        pass_to_pass=p2p,
        baseline_passed_ids=p2p,
        baseline_failed_ids=["tests.test_feature_x::test_new"],
        reference_failing_feature_tests=["tests.test_feature_x::test_error_path"],
    )
    assert dropped["verified"] is False
    assert dropped["all_feature_tests_pass_on_reference"] is False
    assert ok["all_feature_tests_pass_on_reference"] is True


def test_run_harbor_lint_saves_evidence_and_allows_only_shared_verifier(tmp_path: Path, monkeypatch):
    task_dir = tmp_path / "tasks" / "feat_demo"
    task_dir.mkdir(parents=True)

    monkeypatch.setattr(shutil, "which", lambda cmd: "/usr/local/bin/harbor" if cmd == "harbor" else None)

    # Only shared-verifier finding -> allowed
    monkeypatch.setattr(
        subprocess,
        "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(
            args=args[0],
            returncode=0,
            stdout="WARN [shared-verifier] verifier uses environment_mode = shared\n",
            stderr="",
        ),
    )
    res_ok = validator.run_harbor_lint(task_dir)
    assert res_ok["available"] is True
    assert res_ok["passed"] is True
    lint_file = tmp_path / "tasks" / "evidence" / "feat_demo" / "lint.txt"
    assert lint_file.is_file()
    assert "shared-verifier" in lint_file.read_text(encoding="utf-8")

    # Any additional finding -> disallowed
    monkeypatch.setattr(
        subprocess,
        "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(
            args=args[0],
            returncode=1,
            stdout="WARN [shared-verifier] shared\nERROR [missing-schema-version] bad task.toml\n",
            stderr="",
        ),
    )
    res_bad = validator.run_harbor_lint(task_dir)
    assert res_bad["passed"] is False
    assert any("missing-schema-version" in f for f in res_bad["disallowed_findings"])


def test_pass_to_pass_discovery_is_cached_per_image(monkeypatch):
    validator._P2P_CACHE.clear()
    runs = []
    monkeypatch.setattr(validator, "_image_id", lambda tag: "sha256:same-image")

    def fake_uncached(tag, timeout):
        runs.append(tag)
        return ["tests.test_basic::test_ok"], "1 passed"

    monkeypatch.setattr(validator, "_discover_base_pass_to_pass_uncached", fake_uncached)
    first = validator.discover_base_pass_to_pass("ictf-task_a:latest")
    second = validator.discover_base_pass_to_pass("ictf-task_b:latest")
    assert first == second == (["tests.test_basic::test_ok"], "1 passed")
    assert runs == ["ictf-task_a:latest"]
    validator._P2P_CACHE.clear()


def test_pass_to_pass_failure_is_not_cached(monkeypatch):
    validator._P2P_CACHE.clear()
    monkeypatch.setattr(validator, "_image_id", lambda tag: "sha256:img")
    monkeypatch.setattr(validator, "_discover_base_pass_to_pass_uncached", lambda tag, timeout: ([], "boom"))
    assert validator.discover_base_pass_to_pass("ictf-x:latest") == ([], "boom")
    assert validator._P2P_CACHE == {}
