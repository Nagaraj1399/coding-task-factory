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
            ref_root = task_dir / "solution" / "reference"
            for ref_file in ref_root.rglob("*"):
                if ref_file.is_file():
                    rel = ref_file.relative_to(ref_root).as_posix()
                    _run_docker(["cp", str(ref_file), f"{cname}:/app/{rel}"], timeout=30)

        test_file = task_dir / "tests" / "feature_test.py"
        if test_file.is_file():
            _run_docker(["cp", str(test_file), f"{cname}:/app/tests/test_feature_generated.py"], timeout=30)

        res = _run_docker(["exec", cname, "pytest", "-q", "/app/tests"], timeout=120)
        return {
            "exit_code": res.returncode,
            "reward": 1 if res.returncode == 0 else 0,
            "full_output": (res.stdout or "") + (res.stderr or ""),
        }
    finally:
        _run_docker(["rm", "-f", cname], timeout=20)


def validate_task(task_dir: Path) -> dict:
    task_dir = Path(task_dir)
    image_tag = f"ictf-{task_dir.name}:latest"
    build = _run_docker(["build", "-t", image_tag, "-f", str(task_dir / "environment" / "Dockerfile"), str(task_dir / "environment")], timeout=300)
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
        "task_is_solvable": oracle["exit_code"] == 0,
        "feature_test_discriminates": baseline["exit_code"] != 0 and oracle["exit_code"] == 0,
        "regression_isolated": oracle["exit_code"] == 0,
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
