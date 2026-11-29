from __future__ import annotations

import json
from pathlib import Path
import pytest

import cli
import validator


@pytest.mark.live
def test_generate_three_tasks_end_to_end_against_sample_repo(tmp_path: Path):
    out_dir = tmp_path / "tasks_live"
    exit_code = cli.main(["generate", "--repo", "sample_repo", "--count", "3", "--out", str(out_dir)])
    assert exit_code == 0

    jsonl_path = out_dir / "tasks.jsonl"
    assert jsonl_path.is_file()
    lines = [json.loads(line) for line in jsonl_path.read_text(encoding="utf-8").strip().splitlines()]
    assert len(lines) == 3

    axes = {item["varies_axis"].strip().lower() for item in lines}
    assert len(axes) == 3

    for item in lines:
        report = validator.validate_task(Path(item["task_dir"]))
        assert report["verdict"]["task_is_solvable"] is item["verified"]
