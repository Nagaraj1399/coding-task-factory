from __future__ import annotations

import os
import subprocess
import pytest


def _docker_running() -> bool:
    try:
        proc = subprocess.run(
            ["docker", "info"],
            capture_output=True,
            timeout=5,
            check=False,
        )
        return proc.returncode == 0
    except Exception:
        return False


def pytest_collection_modifyitems(config, items):
    has_docker = _docker_running()
    has_groq = bool(os.environ.get("GROQ_API_KEY", "").strip())

    skip_docker = pytest.mark.skip(reason="Docker daemon is not running or docker CLI not installed")
    skip_live = pytest.mark.skip(reason="Live test requires GROQ_API_KEY and running Docker daemon")

    for item in items:
        if "docker" in item.keywords and not has_docker:
            item.add_marker(skip_docker)
        if "live" in item.keywords and not (has_docker and has_groq):
            item.add_marker(skip_live)
