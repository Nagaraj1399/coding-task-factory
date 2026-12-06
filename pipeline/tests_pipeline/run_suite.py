#!/usr/bin/env python3
"""Zero-dependency pytest-compatible runner for pipeline/tests_pipeline/ when pytest is unavailable."""
from __future__ import annotations

from contextlib import contextmanager, redirect_stderr, redirect_stdout
from dataclasses import dataclass
import importlib.util
import inspect
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import traceback
import types


class _SkipException(Exception):
    pass


class _ExcInfo:
    def __init__(self, value=None):
        self.value = value


class _MonkeyPatch:
    def __init__(self):
        self._undo: list[tuple] = []

    def setattr(self, target, name, value):
        sentinel = object()
        old = getattr(target, name, sentinel)
        setattr(target, name, value)
        self._undo.append(("attr", target, name, old, sentinel))

    def setenv(self, name: str, value: str):
        old = os.environ.get(name)
        os.environ[name] = value
        self._undo.append(("env", name, old))

    def undo(self):
        for item in reversed(self._undo):
            if item[0] == "attr":
                _, target, name, old, sentinel = item
                if old is sentinel:
                    delattr(target, name)
                else:
                    setattr(target, name, old)
            elif item[0] == "env":
                _, name, old = item
                if old is None:
                    os.environ.pop(name, None)
                else:
                    os.environ[name] = old


class _Capsys:
    def __init__(self):
        self._out = io.StringIO()
        self._err = io.StringIO()

    @contextmanager
    def capture(self):
        with redirect_stdout(self._out), redirect_stderr(self._err):
            yield

    def readouterr(self):
        out = self._out.getvalue()
        err = self._err.getvalue()
        self._out.seek(0)
        self._out.truncate(0)
        self._err.seek(0)
        self._err.truncate(0)
        return types.SimpleNamespace(out=out, err=err)


def _install_pytest_shim():
    if "pytest" in sys.modules:
        return sys.modules["pytest"]

    mod = types.ModuleType("pytest")

    @contextmanager
    def raises(expected, match: str | None = None):
        info = _ExcInfo()
        try:
            yield info
        except expected as exc:
            info.value = exc
            if match is not None and not re.search(match, str(exc)):
                raise AssertionError(f"Regex {match!r} did not match {str(exc)!r}")
        else:
            raise AssertionError(f"DID NOT RAISE {expected}")

    class _MarkProxy:
        def __getattr__(self, marker_name: str):
            def decorator(fn):
                markers = getattr(fn, "_pytest_markers", set())
                markers.add(marker_name)
                fn._pytest_markers = markers
                return fn
            if marker_name == "skip":
                def skip_dec(reason=""):
                    def inner(fn):
                        fn._skip_reason = reason
                        return fn
                    return inner
                return skip_dec
            return decorator

    mod.raises = raises
    mod.mark = _MarkProxy()
    mod.skip = lambda reason="": (_ for _ in ()).throw(_SkipException(reason))
    sys.modules["pytest"] = mod
    return mod


def _docker_running() -> bool:
    try:
        proc = subprocess.run(["docker", "info"], capture_output=True, timeout=3, check=False)
        return proc.returncode == 0
    except Exception:
        return False


def run_all(marker_filter: str = "not live and not docker") -> dict:
    tests_dir = Path(__file__).resolve().parent
    pipeline_dir = tests_dir.parent
    repo_root = pipeline_dir.parent

    if str(pipeline_dir) not in sys.path:
        sys.path.insert(0, str(pipeline_dir))
    if str(repo_root / "sample_repo") not in sys.path:
        sys.path.insert(0, str(repo_root / "sample_repo"))

    _install_pytest_shim()

    has_docker = _docker_running()
    has_groq = bool(os.environ.get("GEMINI_API_KEY", "").strip() or os.environ.get("GROQ_API_KEY", "").strip())

    results = []
    passed = 0
    failed = 0
    skipped = 0
    t0_all = time.perf_counter()

    for test_file in sorted(tests_dir.glob("test_*.py")):
        spec = importlib.util.spec_from_file_location(test_file.stem, test_file)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)

        for name, obj in inspect.getmembers(module, inspect.isfunction):
            if not name.startswith("test_"):
                continue

            markers = set(getattr(obj, "_pytest_markers", set()))
            skip_reason = getattr(obj, "_skip_reason", None)

            if marker_filter == "not live and not docker" and ("live" in markers or "docker" in markers):
                skip_reason = f"deselected by -m '{marker_filter}' (docker={has_docker}, groq_key={has_groq})"
            elif marker_filter == "docker":
                if "docker" not in markers:
                    continue
                if not has_docker:
                    skip_reason = "Docker daemon is not running or docker CLI not installed"
            elif marker_filter == "live":
                if "live" not in markers:
                    continue
                if not (has_docker and has_groq):
                    skip_reason = "Live test requires GEMINI_API_KEY or GROQ_API_KEY and a running Docker daemon"

            t0 = time.perf_counter()
            if skip_reason:
                skipped += 1
                results.append({
                    "file": test_file.name,
                    "name": name,
                    "markers": sorted(markers),
                    "status": "SKIPPED",
                    "duration_ms": 0,
                    "detail": skip_reason,
                })
                continue

            mp = _MonkeyPatch()
            cap = _Capsys()
            tmp_ctx = tempfile.TemporaryDirectory(prefix="ictf_pytest_")
            try:
                sig = inspect.signature(obj)
                kwargs = {}
                for param in sig.parameters:
                    if param == "tmp_path":
                        kwargs[param] = Path(tmp_ctx.name)
                    elif param == "monkeypatch":
                        kwargs[param] = mp
                    elif param == "capsys":
                        kwargs[param] = cap

                with cap.capture():
                    obj(**kwargs)

                passed += 1
                results.append({
                    "file": test_file.name,
                    "name": name,
                    "markers": sorted(markers),
                    "status": "PASSED",
                    "duration_ms": round((time.perf_counter() - t0) * 1000, 2),
                    "detail": None,
                })
            except _SkipException as exc:
                skipped += 1
                results.append({
                    "file": test_file.name,
                    "name": name,
                    "markers": sorted(markers),
                    "status": "SKIPPED",
                    "duration_ms": round((time.perf_counter() - t0) * 1000, 2),
                    "detail": str(exc),
                })
            except Exception as exc:
                failed += 1
                results.append({
                    "file": test_file.name,
                    "name": name,
                    "markers": sorted(markers),
                    "status": "FAILED",
                    "duration_ms": round((time.perf_counter() - t0) * 1000, 2),
                    "detail": f"{type(exc).__name__}: {exc}\n{traceback.format_exc(limit=4)}",
                })
            finally:
                mp.undo()
                tmp_ctx.cleanup()

    return {
        "marker_filter": marker_filter,
        "has_docker": has_docker,
        "has_groq_key": has_groq,
        "summary": {
            "total": len(results),
            "passed": passed,
            "failed": failed,
            "skipped": skipped,
            "duration_ms": round((time.perf_counter() - t0_all) * 1000, 2),
        },
        "tests": results,
    }


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "not live and not docker"
    if "--json" in sys.argv:
        report = run_all(mode if mode != "--json" else "not live and not docker")
        print(json.dumps(report, indent=2))
        raise SystemExit(1 if report["summary"]["failed"] > 0 else 0)

    report = run_all(mode)
    for item in report["tests"]:
        tag = item["status"]
        print(f"{item['file']}::{item['name']} {tag} ({item['duration_ms']}ms)")
        if item["detail"] and tag == "FAILED":
            print(item["detail"])
    s = report["summary"]
    print(f"\n{s['passed']} passed, {s['failed']} failed, {s['skipped']} skipped in {s['duration_ms']}ms")
    raise SystemExit(1 if s["failed"] > 0 else 0)
