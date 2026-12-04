from __future__ import annotations

import json
from pathlib import Path
import subprocess
import uuid


def _run_docker(args: list[str], timeout: int = 120) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["docker", *args],
        capture_output=True,
        text=True,
        timeout=timeout,
        check=False,
    )


def run_trial(task_dir: Path, image_tag: str, apply_reference: bool) -> dict:
    cname = f"ictf-{task_dir.name}-{uuid.uuid4().hex[:8]}"
    try:
        start = _run_docker(["run", "-d", "--name", cname, image_tag, "sleep", "300"], timeout=30)
        if start.returncode != 0:
            return {"exit_code": start.returncode, "reward": 0, "full_output": start.stderr or start.stdout}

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
                        "reward": 0,
                        "full_output": (apply_res.stdout or "") + (apply_res.stderr or ""),
                    }

        _run_docker(["exec", cname, "mkdir", "-p", "/tests", "/logs/verifier"], timeout=15)
        tests_root = task_dir / "tests"
        if tests_root.is_dir():
            for test_item in sorted(tests_root.iterdir()):
                if test_item.is_file():
                    _run_docker(["cp", str(test_item), f"{cname}:/tests/{test_item.name}"], timeout=30)

        res = _run_docker(["exec", cname, "bash", "/tests/test.sh"], timeout=120)
        reward_proc = _run_docker(["exec", cname, "cat", "/logs/verifier/reward.txt"], timeout=15)
        reward_text = (reward_proc.stdout or "").strip()
        reward = 1 if reward_text == "1" else (1 if res.returncode == 0 and not reward_text else 0)
        return {
            "exit_code": res.returncode,
            "reward": reward,
            "full_output": (res.stdout or "") + (res.stderr or ""),
        }
    finally:
        _run_docker(["rm", "-f", cname], timeout=20)


def validate_task(task_dir: Path) -> dict:
    task_dir = Path(task_dir)
    image_tag = f"ictf-{task_dir.name}:latest"
    build = _run_docker(
        ["build", "-t", image_tag, "-f", str(task_dir / "environment" / "Dockerfile"), str(task_dir / "environment")],
        timeout=300,
    )
    if build.returncode != 0:
        report = {
            "feature_id": task_dir.name,
            "verdict": {
                "task_is_solvable": False,
                "feature_test_discriminates": False,
                "regression_isolated": False,
            },
            "oracle_trial": {"exit_code": build.returncode, "reward": 0, "full_output": build.stderr or build.stdout},
            "baseline_trial": {"exit_code": 1, "reward": 0, "full_output": "Build failed"},
        }
        (task_dir / "validation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        return report

    oracle = run_trial(task_dir, image_tag, apply_reference=True)
    baseline = run_trial(task_dir, image_tag, apply_reference=False)

    verdict = {
        "task_is_solvable": oracle["exit_code"] == 0 and oracle["reward"] == 1,
        "feature_test_discriminates": baseline["exit_code"] != 0 and oracle["exit_code"] == 0,
        "regression_isolated": oracle["exit_code"] == 0 and oracle["reward"] == 1,
    }
    report = {
        "feature_id": task_dir.name,
        "docker_image": image_tag,
        "verdict": verdict,
        "oracle_trial": oracle,
        "baseline_trial": baseline,
    }
    (task_dir / "validation_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report
