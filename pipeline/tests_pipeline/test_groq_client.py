from __future__ import annotations

import io
import json
from pathlib import Path
import time
import urllib.error
import urllib.request
import pytest

import groq_client

FIXTURES_DIR = Path(__file__).parent / "fixtures" / "groq"


def _load_fixture(name: str) -> dict:
    return json.loads((FIXTURES_DIR / name).read_text(encoding="utf-8"))


class _FakeResponse:
    def __init__(self, status: int, body: dict):
        self.status = status
        self._raw = json.dumps(body).encode("utf-8")

    def read(self) -> bytes:
        return self._raw

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def test_call_chat_happy_path_returns_content(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "unit-test-dummy-key")
    fixture = _load_fixture("task_ideation_happy_path.json")
    calls = {"count": 0}

    def fake_urlopen(req, timeout=60):
        calls["count"] += 1
        return _FakeResponse(200, fixture)

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    out = groq_client.call_chat([{"role": "user", "content": "propose"}], response_format_json=True)
    assert out == fixture["choices"][0]["message"]["content"]
    assert calls["count"] == 1


def test_call_chat_sends_user_agent_header(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "unit-test-dummy-key")
    fixture = _load_fixture("task_ideation_happy_path.json")
    captured = {}

    def fake_urlopen(req, timeout=60):
        captured["req"] = req
        return _FakeResponse(200, fixture)

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    groq_client.call_chat([{"role": "user", "content": "propose"}], response_format_json=True)
    ua = captured["req"].get_header("User-agent")
    assert ua and len(ua.strip()) > 0


def test_call_chat_retries_on_http_5xx_then_succeeds(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "unit-test-dummy-key")
    monkeypatch.setattr(time, "sleep", lambda _: None)
    seq_spec = _load_fixture("http_500_then_ok.json")["sequence"]
    happy_fixture = _load_fixture(seq_spec[1]["fixture"])
    calls = {"count": 0}

    def fake_urlopen(req, timeout=60):
        idx = calls["count"]
        calls["count"] += 1
        step = seq_spec[idx]
        if step["status"] >= 500:
            raise urllib.error.HTTPError(
                url=req.full_url,
                code=step["status"],
                msg="Server Error",
                hdrs=None,
                fp=io.BytesIO(step["body"].encode("utf-8")),
            )
        return _FakeResponse(200, happy_fixture)

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    out = groq_client.call_chat([{"role": "user", "content": "hi"}], response_format_json=True)
    assert out == happy_fixture["choices"][0]["message"]["content"]
    assert calls["count"] == 2


def test_call_chat_gives_up_after_max_retries_on_persistent_5xx(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "unit-test-dummy-key")
    monkeypatch.setattr(time, "sleep", lambda _: None)
    calls = {"count": 0}

    def fake_urlopen(req, timeout=60):
        calls["count"] += 1
        raise urllib.error.HTTPError(
            url=req.full_url,
            code=500,
            msg="Internal Server Error",
            hdrs=None,
            fp=io.BytesIO(b"upstream error"),
        )

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    with pytest.raises(groq_client.GroqError, match="500"):
        groq_client.call_chat([{"role": "user", "content": "hi"}], max_retries=3)
    assert calls["count"] == 3


def test_call_chat_raises_groq_error_on_non_json_when_json_required(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "unit-test-dummy-key")
    monkeypatch.setattr(time, "sleep", lambda _: None)
    bad_fixture = _load_fixture("non_json_response.json")

    monkeypatch.setattr(
        urllib.request,
        "urlopen",
        lambda req, timeout=60: _FakeResponse(200, bad_fixture),
    )

    with pytest.raises(groq_client.GroqError, match="not valid json"):
        groq_client.call_chat([{"role": "user", "content": "hi"}], response_format_json=True, max_retries=3)


def test_call_chat_does_not_retry_on_4xx_auth_error(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "bad-key")
    monkeypatch.setattr(time, "sleep", lambda _: None)
    calls = {"count": 0}

    def fake_urlopen(req, timeout=60):
        calls["count"] += 1
        raise urllib.error.HTTPError(
            url=req.full_url,
            code=401,
            msg="Unauthorized",
            hdrs=None,
            fp=io.BytesIO(b"invalid api key"),
        )

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    with pytest.raises(groq_client.GroqError, match="401"):
        groq_client.call_chat([{"role": "user", "content": "hi"}], max_retries=3)
    assert calls["count"] == 1
