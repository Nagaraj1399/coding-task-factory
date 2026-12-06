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
    has_groq = bool(
        os.environ.get("GEMINI_API_KEY", "").strip() or os.environ.get("GROQ_API_KEY", "").strip()
    )

    skip_docker = pytest.mark.skip(reason="Docker daemon is not running or docker CLI not installed")
    skip_live = pytest.mark.skip(reason="Live test requires GEMINI_API_KEY or GROQ_API_KEY and a running Docker daemon")

    for item in items:
        if "docker" in item.keywords and not has_docker:
            item.add_marker(skip_docker)
        if "live" in item.keywords and not (has_docker and has_groq):
            item.add_marker(skip_live)


_LLM_ENV_VARS = (
    "LLM_PROVIDER", "LLM_MODEL", "LLM_API_KEY", "LLM_BASE_URL", "GEMINI_API_KEY",
    "LLM_TIMEOUT_SEC", "LLM_REASONING_EFFORT",
)


@pytest.fixture(autouse=True)
def _isolate_llm_env(request, monkeypatch):
    """Unit tests must not depend on model keys exported in the developer's shell."""
    if "live" in request.keywords:
        return
    for name in _LLM_ENV_VARS:
        monkeypatch.delenv(name, raising=False)
