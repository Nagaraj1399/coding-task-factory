from __future__ import annotations

import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import uuid
import xml.etree.ElementTree as ET


ALLOWED_LINT_FINDINGS = {"shared-verifier"}


def _run_docker(args: list[str], timeout: int = 300) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["docker", *args],
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
    )


def parse_reward(raw_text: str | None) -> float | None:
    """Parse /logs/verifier/reward.txt as a finite float; missing or unparsable -> None."""
    if raw_text is None:
        return None
    cleaned = raw_text.strip()
    if not cleaned:
        return None
    try:
        val = float(cleaned)
    except ValueError:
        return None
    if math.isnan(val) or math.isinf(val):
        return None
    return val


def parse_junit_xml(xml_text: str) -> tuple[list[str], list[str]]:
    """Parse pytest JUnit XML into (passed_ids, failed_ids) in exact '<classname>::<name>' format.

    Skipped and xfailed test cases (<skipped>) are neutral: neither pass nor fail.
    Only <failure> and <error> elements count as failures.
    """
    passed: list[str] = []
    failed: list[str] = []
    if not xml_text or not xml_text.strip():
        return passed, failed

    try:
        root = ET.fromstring(xml_text)  # noqa: S314 - JUnit XML written by pytest in our own container
    except ET.ParseError:
        return passed, failed

    for tc in root.iter("testcase"):
        name = tc.attrib.get("name", "")
        classname = tc.attrib.get("classname", "")
        key = f"{classname}::{name}" if classname else name

        if tc.find("failure") is not None or tc.find("error") is not None:
            failed.append(key)
        elif tc.find("skipped") is not None:
            continue
        else:
            passed.append(key)
    return passed, failed


# pass_to_pass depends only on the task image (repository, commit, dependencies), which is the same for
# every task and every solver attempt in a batch. Cache it by Docker image ID so the full upstream suite
# runs once per image instead of once per attempt.
_P2P_CACHE: dict[str, tuple[list[str], str]] = {}


def _image_id(image_tag: str) -> str | None:
    proc = _run_docker(["image", "inspect", "--format", "{{.Id}}", image_tag], timeout=30)
    image_id = (proc.stdout or "").strip()
    return image_id if proc.returncode == 0 and image_id else None


def discover_base_pass_to_pass(image_tag: str, timeout: int = 300) -> tuple[list[str], str]:
    """Collect real pass_to_pass IDs by running the untouched repo's suite in a container (cached per image)."""
    image_id = _image_id(image_tag)
    if image_id and image_id in _P2P_CACHE:
        return _P2P_CACHE[image_id]
    passed, output = _discover_base_pass_to_pass_uncached(image_tag, timeout)
    if image_id and passed:
        _P2P_CACHE[image_id] = (passed, output)
    return passed, output


def _discover_base_pass_to_pass_uncached(image_tag: str, timeout: int) -> tuple[list[str], str]:
    cname = f"ictf-base-{uuid.uuid4().hex[:8]}"
    try:
        start = _run_docker(["run", "-d", "--name", cname, image_tag, "sleep", "600"], timeout=30)
        if start.returncode != 0:
            return [], start.stderr or start.stdout

        res = _run_docker(
            [
                "exec",
                cname,
                "pytest",
                "-q",
                "-p",
                "no:cacheprovider",
                "--junitxml=/tmp/base.xml",  # noqa: S108 - path inside the throwaway container
                "/app/tests",
            ],
            timeout=timeout,
        )
        xml_proc = _run_docker(["exec", cname, "cat", "/tmp/base.xml"], timeout=30)
        if xml_proc.returncode != 0:
            return [], (res.stdout or "") + (res.stderr or "")

        passed, _failed = parse_junit_xml(xml_proc.stdout or "")
        return passed, (res.stdout or "") + (res.stderr or "")
    finally:
        _run_docker(["rm", "-f", cname], timeout=20)


def _eval_reward_with_script(
    task_dir: Path,
    junit_xml_text: str,
) -> float | None:
    """Execute the task's own tests/compute_reward.py against captured JUnit XML."""
    script_path = task_dir / "tests" / "compute_reward.py"
    f2p_path = task_dir / "tests" / "fail_to_pass.json"
    p2p_path = task_dir / "tests" / "pass_to_pass.json"
    if not junit_xml_text.strip() or not script_path.is_file():
        return None

    with tempfile.TemporaryDirectory(prefix="ictf_reward_") as tmp:
        xml_file = Path(tmp) / "results.xml"
        reward_file = Path(tmp) / "reward.txt"
        xml_file.write_text(junit_xml_text, encoding="utf-8")
        proc = subprocess.run(
            [
                sys.executable,
                str(script_path),
                str(xml_file),
                str(f2p_path),
                str(p2p_path),
                str(reward_file),
            ],
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        if proc.returncode != 0 or not reward_file.is_file():
            return None
        return parse_reward(reward_file.read_text(encoding="utf-8"))


def run_trial(task_dir: Path, image_tag: str, apply_reference: bool) -> dict:
    cname = f"ictf-{task_dir.name}-{uuid.uuid4().hex[:8]}"
    try:
        start = _run_docker(["run", "-d", "--name", cname, image_tag, "sleep", "600"], timeout=30)
        if start.returncode != 0:
            return {
                "exit_code": start.returncode,
                "reward": None,
                "full_output": start.stderr or start.stdout,
                "passed_ids": [],
                "failed_ids": [],
                "junit_xml": "",
            }

        if apply_reference:
            _run_docker(["exec", cname, "mkdir", "-p", "/solution"], timeout=15)
            patch_file = task_dir / "solution" / "solution.patch"
            solve_sh = task_dir / "solution" / "solve.sh"
            if patch_file.is_file() and solve_sh.is_file():
                _run_docker(["cp", str(patch_file), f"{cname}:/solution/solution.patch"], timeout=30)
                _run_docker(["cp", str(solve_sh), f"{cname}:/solution/solve.sh"], timeout=30)
                apply_res = _run_docker(["exec", cname, "bash", "/solution/solve.sh"], timeout=60)
                if apply_res.returncode != 0:
                    return {
                        "exit_code": apply_res.returncode,
                        "reward": None,
                        "full_output": (apply_res.stdout or "") + (apply_res.stderr or ""),
                        "passed_ids": [],
                        "failed_ids": [],
                        "junit_xml": "",
                    }

        _run_docker(["exec", cname, "mkdir", "-p", "/tests", "/logs/verifier"], timeout=15)
        tests_root = task_dir / "tests"
        if tests_root.is_dir():
            for test_item in sorted(tests_root.iterdir()):
                if test_item.is_file():
                    _run_docker(["cp", str(test_item), f"{cname}:/tests/{test_item.name}"], timeout=30)

        res = _run_docker(["exec", cname, "bash", "/tests/test.sh"], timeout=300)
        reward_proc = _run_docker(["exec", cname, "cat", "/logs/verifier/reward.txt"], timeout=15)
        reward = parse_reward(reward_proc.stdout if reward_proc.returncode == 0 else None)

        xml_proc = _run_docker(["exec", cname, "cat", "/tmp/pytest-results.xml"], timeout=30)
        junit_xml = xml_proc.stdout if xml_proc.returncode == 0 else ""
        passed_ids, failed_ids = parse_junit_xml(junit_xml)

        return {
            "exit_code": res.returncode,
            "reward": reward,
            "full_output": (res.stdout or "") + (res.stderr or ""),
            "passed_ids": passed_ids,
            "failed_ids": failed_ids,
            "junit_xml": junit_xml,
        }
    finally:
        _run_docker(["rm", "-f", cname], timeout=20)


def compute_verdict(
    oracle_reward: float | None,
    baseline_reward: float | None,
    pass_to_pass: list[str],
    baseline_passed_ids: list[str],
    baseline_failed_ids: list[str],
    reference_failing_feature_tests: list[str] | None = None,
) -> dict[str, bool]:
    """Compute Harbor 0.25 verification verdict.

    A task is VERIFIED only when:
    - oracle reward == 1.0 (not None)
    - baseline (nop) reward == 0.0 (not None)
    - all pass_to_pass tests passed in the baseline run
    - every feature test passes with the reference solution. Without this check a feature test
      that the reference fails would silently drop out of fail_to_pass.json, so oracle would still
      score 1.0 while the behaviour that test covers is never graded.
    """
    baseline_passed_set = set(baseline_passed_ids)
    baseline_failed_set = set(baseline_failed_ids)
    all_p2p_baseline_passed = bool(pass_to_pass) and all(
        tid in baseline_passed_set and tid not in baseline_failed_set
        for tid in pass_to_pass
    )
    oracle_ok = oracle_reward is not None and oracle_reward == 1.0
    baseline_ok = baseline_reward is not None and baseline_reward == 0.0
    feature_tests_ok = not reference_failing_feature_tests
    verified = oracle_ok and baseline_ok and all_p2p_baseline_passed and feature_tests_ok
    return {
        "verified": verified,
        "all_feature_tests_pass_on_reference": feature_tests_ok,
        "task_is_solvable": verified,
        "feature_test_discriminates": oracle_ok and baseline_ok,
        "regression_isolated": oracle_ok and all_p2p_baseline_passed,
        "baseline_pass_to_pass_ok": all_p2p_baseline_passed,
    }


def _extract_disallowed_lint_findings(output: str, returncode: int) -> list[str]:
    """Extract harbor lint findings other than the allowed 'shared-verifier' finding."""
    disallowed: list[str] = []
    # Match structured lint lines (warnings/errors/codes) and ignore headers/summary/blank lines
    finding_line_re = re.compile(
        r"(?:\b(?:ERROR|WARN(?:ING)?|FAIL)\b|\[[a-z0-9_-]+\]|^\s*[-*•]\s+)",
        re.IGNORECASE,
    )
    for raw_line in output.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        lower = line.lower()
        if any(allowed in lower for allowed in ALLOWED_LINT_FINDINGS):
            continue
        if finding_line_re.search(line):
            disallowed.append(line)

    if returncode != 0 and not disallowed and not any(
        allowed in output.lower() for allowed in ALLOWED_LINT_FINDINGS
    ):
        disallowed.append(output.strip() or f"harbor lint exited with code {returncode}")
    return disallowed


def run_harbor_lint(task_dir: Path) -> dict:
    """If `harbor` CLI is on PATH, run `harbor lint <task_dir>` and save output to
    `<task_dir>/../evidence/<feature_id>/lint.txt`. Only `shared-verifier` is allowed.
    """
    task_dir = Path(task_dir)
    harbor_bin = shutil.which("harbor")
    if not harbor_bin:
        return {
            "available": False,
            "passed": True,
            "returncode": None,
            "lint_path": None,
            "output": "",
            "disallowed_findings": [],
        }

    proc = subprocess.run(
        [harbor_bin, "lint", str(task_dir)],
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    combined = ((proc.stdout or "") + (proc.stderr or "")).strip()

    evidence_dir = task_dir.parent / "evidence" / task_dir.name
    evidence_dir.mkdir(parents=True, exist_ok=True)
    lint_path = evidence_dir / "lint.txt"
    lint_path.write_text(combined + ("\n" if combined else ""), encoding="utf-8")

    disallowed = _extract_disallowed_lint_findings(combined, proc.returncode)
    return {
        "available": True,
        "passed": len(disallowed) == 0,
        "returncode": proc.returncode,
        "lint_path": str(lint_path),
        "output": combined,
        "disallowed_findings": disallowed,
    }


def validate_task(task_dir: Path) -> dict:
    task_dir = Path(task_dir)
    image_tag = f"ictf-{task_dir.name}:latest"
    build = _run_docker(
        [
            "build",
            "-t",
            image_tag,
            "-f",
            str(task_dir / "environment" / "Dockerfile"),
            str(task_dir / "environment"),
        ],
        timeout=900,
    )
    if build.returncode != 0:
        report = {
            "feature_id": task_dir.name,
            "pass_to_pass": [],
            "fail_to_pass": [],
            "verdict": {
                "verified": False,
                "task_is_solvable": False,
                "feature_test_discriminates": False,
                "regression_isolated": False,
                "baseline_pass_to_pass_ok": False,
            },
            "oracle_trial": {
                "exit_code": build.returncode,
                "reward": None,
                "full_output": build.stderr or build.stdout,
            },
            "baseline_trial": {
                "exit_code": 1,
                "reward": None,
                "full_output": "Build failed",
            },
        }
        (task_dir / "validation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        return report

    # 1. Discover real pass_to_pass from the untouched repo inside the built container
    pass_to_pass, _base_out = discover_base_pass_to_pass(image_tag)
    tests_dir = task_dir / "tests"
    tests_dir.mkdir(parents=True, exist_ok=True)
    (tests_dir / "pass_to_pass.json").write_text(
        json.dumps(pass_to_pass, indent=2) + "\n",
        encoding="utf-8",
    )

    # 2. Run baseline (nop) and oracle trials with the feature test present
    baseline = run_trial(task_dir, image_tag, apply_reference=False)
    oracle = run_trial(task_dir, image_tag, apply_reference=True)

    # 3. Derive real fail_to_pass: feature test cases that fail on untouched repo and pass after patch
    pass_to_pass_set = set(pass_to_pass)
    oracle_passed_set = set(oracle.get("passed_ids", []))
    feature_module_prefix = f"tests.test_feature_{task_dir.name}::"
    fail_to_pass = [
        tid
        for tid in baseline.get("failed_ids", [])
        if tid in oracle_passed_set
        and tid not in pass_to_pass_set
        and (tid.startswith(feature_module_prefix) or "test_feature_" in tid)
    ]
    if not fail_to_pass:
        fail_to_pass = [
            tid
            for tid in baseline.get("failed_ids", [])
            if tid in oracle_passed_set and tid not in pass_to_pass_set
        ]

    # Feature tests the reference solution itself fails. These must never be dropped silently.
    reference_failing_feature_tests = [
        tid
        for tid in oracle.get("failed_ids", [])
        if tid.startswith(feature_module_prefix) or "test_feature_" in tid
    ]

    (tests_dir / "fail_to_pass.json").write_text(
        json.dumps(fail_to_pass, indent=2) + "\n",
        encoding="utf-8",
    )

    # 4. Compute rewards against the finalized pass_to_pass.json and fail_to_pass.json
    if oracle.get("junit_xml"):
        oracle["reward"] = _eval_reward_with_script(task_dir, oracle["junit_xml"])
    if baseline.get("junit_xml"):
        baseline["reward"] = _eval_reward_with_script(task_dir, baseline["junit_xml"])

    verdict = compute_verdict(
        oracle_reward=oracle.get("reward"),
        baseline_reward=baseline.get("reward"),
        pass_to_pass=pass_to_pass,
        baseline_passed_ids=baseline.get("passed_ids", []),
        baseline_failed_ids=baseline.get("failed_ids", []),
        reference_failing_feature_tests=reference_failing_feature_tests,
    )

    report = {
        "feature_id": task_dir.name,
        "docker_image": image_tag,
        "pass_to_pass": pass_to_pass,
        "fail_to_pass": fail_to_pass,
        "reference_failing_feature_tests": reference_failing_feature_tests,
        "verdict": verdict,
        "oracle_trial": {
            "exit_code": oracle["exit_code"],
            "reward": oracle["reward"],
            "full_output": oracle["full_output"],
        },
        "baseline_trial": {
            "exit_code": baseline["exit_code"],
            "reward": baseline["reward"],
            "full_output": baseline["full_output"],
        },
    }
    (task_dir / "validation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
