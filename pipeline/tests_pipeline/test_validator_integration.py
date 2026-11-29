from __future__ import annotations

from pathlib import Path
import subprocess
import uuid
import pytest

import validator

SHIPPED_TASKS = [
    Path("tasks/low-stock-filter"),
    Path("tasks/search-items-by-name"),
    Path("tasks/rename-item-cli"),
]


@pytest.mark.docker
def test_validator_oracle_trial_passes_on_all_three_shipped_tasks():
    for task_dir in SHIPPED_TASKS:
        report = validator.validate_task(task_dir)
        assert report["verdict"]["task_is_solvable"] is True, f"{task_dir} failed oracle trial"


@pytest.mark.docker
def test_validator_baseline_trial_fails_feature_but_passes_regression_on_all_three():
    for task_dir in SHIPPED_TASKS:
        report = validator.validate_task(task_dir)
        assert report["verdict"]["feature_test_discriminates"] is True, f"{task_dir} did not discriminate"
        assert report["verdict"]["regression_isolated"] is True, f"{task_dir} regressed baseline"


@pytest.mark.docker
def test_docker_cp_overlay_does_not_nest_directories(tmp_path: Path):
    env_dir = tmp_path / "env"
    env_dir.mkdir()
    (env_dir / "Dockerfile").write_text(
        "FROM python:3.11-slim\n"
        "RUN mkdir -p /app/pkg && echo 'orig' > /app/pkg/existing.txt\n"
        'CMD ["sleep", "60"]\n',
        encoding="utf-8",
    )
    tag = f"ictf-cp-test-{uuid.uuid4().hex[:8]}"
    cname = f"ictf-cp-ctr-{uuid.uuid4().hex[:8]}"
    subprocess.run(["docker", "build", "-t", tag, str(env_dir)], check=True)
    try:
        subprocess.run(["docker", "run", "-d", "--name", cname, tag], check=True)
        overlay_dir = tmp_path / "overlay"
        overlay_dir.mkdir()
        (overlay_dir / "existing.txt").write_text("replaced", encoding="utf-8")
        (overlay_dir / "new_file.txt").write_text("added", encoding="utf-8")

        for f in overlay_dir.iterdir():
            subprocess.run(["docker", "cp", str(f), f"{cname}:/app/pkg/{f.name}"], check=True)

        listing = subprocess.run(
            ["docker", "exec", cname, "ls", "-1", "/app/pkg"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.splitlines()
        assert sorted(listing) == ["existing.txt", "new_file.txt"]
    finally:
        subprocess.run(["docker", "rm", "-f", cname], check=False)
        subprocess.run(["docker", "rmi", "-f", tag], check=False)
