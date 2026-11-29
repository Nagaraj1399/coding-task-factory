from __future__ import annotations

from pathlib import Path
import shutil


def scaffold_task(
    spec: dict,
    commit_sha: str,
    base_repo_dir: str | Path,
    out_dir: str | Path,
    reference_files: dict[str, str],
    feature_test_code: str,
    human_corrections: list[str] | None = None,
) -> Path:
    feature_id = spec["feature_id"]
    task_dir = Path(out_dir) / feature_id
    env_dir = task_dir / "environment"
    sol_ref_dir = task_dir / "solution" / "reference"
    tests_dir = task_dir / "tests"

    env_dir.mkdir(parents=True, exist_ok=True)
    sol_ref_dir.mkdir(parents=True, exist_ok=True)
    tests_dir.mkdir(parents=True, exist_ok=True)

    reqs = "\n".join(f"- {r}" for r in spec.get("requirements", []))
    acs = "\n".join(f"- {a}" for a in spec.get("acceptance_criteria", []))
    corrections_block = ""
    if human_corrections:
        corrections_block = "\n\n## Human Corrections\n" + "\n".join(f"- {c}" for c in human_corrections)

    (task_dir / "instruction.md").write_text(
        f"# {spec.get('title', feature_id)}\n\n"
        f"Feature ID: `{feature_id}`\n"
        f"Variation Axis: `{spec.get('varies_axis', '')}`\n\n"
        f"## Requirements\n{reqs}\n\n"
        f"## Acceptance Criteria\n{acs}\n\n"
        f"## Regression Risk Notes\n{spec.get('regression_risk_notes', '')}"
        f"{corrections_block}\n",
        encoding="utf-8",
    )

    (task_dir / "task.toml").write_text(
        f'version = "1.0"\n'
        f'feature_id = "{feature_id}"\n'
        f'varies_axis = "{spec.get("varies_axis", "")}"\n'
        f'base_commit = "{commit_sha}"\n\n'
        f"[verifier]\n"
        f'reward_path = "/logs/verifier/reward.txt"\n',
        encoding="utf-8",
    )

    base_repo = Path(base_repo_dir)
    repo_copy = env_dir / "repo"
    if repo_copy.exists():
        shutil.rmtree(repo_copy)
    if base_repo.is_dir():
        shutil.copytree(base_repo, repo_copy, ignore=shutil.ignore_patterns(".git", "__pycache__", ".pytest_cache"))

    (env_dir / "Dockerfile").write_text(
        "FROM python:3.11-slim\n"
        "WORKDIR /app\n"
        "RUN pip install --no-cache-dir pytest==8.3.3\n"
        "COPY repo/ /app/\n"
        'CMD ["bash"]\n',
        encoding="utf-8",
    )

    copy_lines = []
    for rel_path, content in reference_files.items():
        dest = sol_ref_dir / rel_path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(content, encoding="utf-8")
        copy_lines.append(f"cp /solution/reference/{rel_path} /app/{rel_path}")

    solve_script = "#!/usr/bin/env bash\nset -euo pipefail\n" + "\n".join(copy_lines) + "\n"
    (task_dir / "solution" / "solve.sh").write_text(solve_script, encoding="utf-8")

    (tests_dir / "feature_test.py").write_text(feature_test_code, encoding="utf-8")
    (tests_dir / "test.sh").write_text(
        "#!/usr/bin/env bash\n"
        "set -euo pipefail\n"
        "mkdir -p /logs/verifier\n"
        "cp /tests/feature_test.py /app/tests/test_feature_generated.py\n"
        "if pytest -q /app/tests; then\n"
        '  echo "1" > /logs/verifier/reward.txt\n'
        "  exit 0\n"
        "else\n"
        '  echo "0" > /logs/verifier/reward.txt\n'
        "  exit 1\n"
        "fi\n",
        encoding="utf-8",
    )

    return task_dir
