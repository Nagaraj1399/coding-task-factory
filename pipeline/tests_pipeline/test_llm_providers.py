from __future__ import annotations

import io
import json
import time
import urllib.error
import urllib.request

import pytest

import groq_client


class _Resp:
    def __init__(self, content: str):
        self.status = 200
        self._raw = json.dumps({"choices": [{"message": {"content": content}}]}).encode("utf-8")

    def read(self):
        return self._raw

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False


def _http_error(req, code: int, body: bytes, headers=None):
    return urllib.error.HTTPError(url=req.full_url, code=code, msg="err", hdrs=headers, fp=io.BytesIO(body))


def test_gemini_is_used_when_gemini_key_is_set(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "g-key")
    monkeypatch.setenv("GROQ_API_KEY", "q-key")
    captured = {}

    def fake_urlopen(req, timeout=60):
        captured["req"] = req
        return _Resp('{"ok": true}')

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    out = groq_client.call_chat([{"role": "user", "content": "hi"}], model="openai/gpt-oss-120b")
    req = captured["req"]
    body = json.loads(req.data.decode("utf-8"))
    assert req.full_url.startswith("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions")
    assert req.get_header("Authorization") == "Bearer g-key"
    assert body["model"] == "gemini-3.8-flash"  # Groq-style id falls back to the Gemini default
    assert "response_format" not in body
    assert json.loads(out) == {"ok": True}


def test_groq_is_default_without_gemini_key_and_keeps_json_mode(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "q-key")
    captured = {}

    def fake_urlopen(req, timeout=60):
        captured["req"] = req
        return _Resp('{"ok": 1}')

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    groq_client.call_chat([{"role": "user", "content": "hi"}])
    body = json.loads(captured["req"].data.decode("utf-8"))
    assert captured["req"].full_url == groq_client.GROQ_API_URL
    assert body["model"] == "openai/gpt-oss-120b"
    assert body["response_format"] == {"type": "json_object"}


def test_llm_model_env_overrides_model(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "g-key")
    monkeypatch.setenv("LLM_MODEL", "gemini-custom")
    assert groq_client.resolve_model("anything", "gemini") == "gemini-custom"


def test_missing_key_names_the_right_variable(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    with pytest.raises(groq_client.GroqError, match="GEMINI_API_KEY"):
        groq_client.call_chat([{"role": "user", "content": "hi"}])


def test_rate_limit_429_waits_then_succeeds_without_using_retries(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "g-key")
    sleeps = []
    monkeypatch.setattr(time, "sleep", lambda s: sleeps.append(s))
    calls = {"n": 0}

    def fake_urlopen(req, timeout=60):
        calls["n"] += 1
        if calls["n"] <= 2:
            raise _http_error(req, 429, b'{"error": {"message": "Rate limit. Please try again in 7.5s"}}')
        return _Resp('{"done": true}')

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    out = groq_client.call_chat([{"role": "user", "content": "hi"}], max_retries=1)
    assert json.loads(out) == {"done": True}
    assert calls["n"] == 3
    assert sleeps == [8.5, 8.5]


def test_413_too_large_is_not_retried_and_explains(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "q-key")
    calls = {"n": 0}

    def fake_urlopen(req, timeout=60):
        calls["n"] += 1
        raise _http_error(req, 413, b"Request too large: TPM limit 8000")

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    with pytest.raises(groq_client.GroqError, match="too large"):
        groq_client.call_chat([{"role": "user", "content": "hi"}], max_retries=3)
    assert calls["n"] == 1


def test_extract_json_text_handles_fences_and_prose():
    assert json.loads(groq_client.extract_json_text('```json\n{"a": 1}\n```')) == {"a": 1}
    assert json.loads(groq_client.extract_json_text('Here you go:\n{"a": {"b": 2}}\nThanks')) == {"a": {"b": 2}}
    with pytest.raises(json.JSONDecodeError):
        groq_client.extract_json_text("no json here")


def test_overloaded_503_backs_off_and_recovers(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "g-key")
    sleeps = []
    monkeypatch.setattr(time, "sleep", lambda s: sleeps.append(s))
    calls = {"n": 0}

    def fake_urlopen(req, timeout=60):
        calls["n"] += 1
        if calls["n"] <= 3:
            raise _http_error(req, 503, b'{"error": {"code": 503, "status": "UNAVAILABLE", "message": "high demand"}}')
        return _Resp('{"ok": true}')

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    out = groq_client.call_chat([{"role": "user", "content": "hi"}], max_retries=1)
    assert json.loads(out) == {"ok": True}
    assert sleeps == [15.0, 30.0, 45.0]


def test_overload_gives_up_after_wait_budget(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "g-key")
    monkeypatch.setattr(time, "sleep", lambda s: None)

    def fake_urlopen(req, timeout=60):
        raise _http_error(req, 503, b"high demand")

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    with pytest.raises(groq_client.GroqError, match="503"):
        groq_client.call_chat([{"role": "user", "content": "hi"}], max_retries=2, max_rate_limit_waits=2)


def test_timeout_and_reasoning_effort_come_from_env(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "g-key")
    monkeypatch.setenv("LLM_TIMEOUT_SEC", "420")
    monkeypatch.setenv("LLM_REASONING_EFFORT", "low")
    captured = {}

    def fake_urlopen(req, timeout=60):
        captured["timeout"] = timeout
        captured["body"] = json.loads(req.data.decode("utf-8"))
        return _Resp('{"ok": true}')

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    groq_client.call_chat([{"role": "user", "content": "hi"}])
    assert captured["timeout"] == 420
    assert captured["body"]["reasoning_effort"] == "low"


def test_default_timeout_is_five_minutes_and_timeouts_explain_fixes(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "g-key")
    monkeypatch.setattr(time, "sleep", lambda s: None)
    seen = []

    def fake_urlopen(req, timeout=60):
        seen.append(timeout)
        raise TimeoutError("The read operation timed out")

    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    with pytest.raises(groq_client.GroqError, match="LLM_TIMEOUT_SEC"):
        groq_client.call_chat([{"role": "user", "content": "hi"}], max_retries=2)
    assert seen == [300, 300]


def test_endpoint_rejects_non_https_base_url(monkeypatch):
    monkeypatch.setenv("LLM_BASE_URL", "file:///etc/passwd")
    with pytest.raises(groq_client.GroqError, match="https"):
        groq_client._endpoint("gemini")
    monkeypatch.setenv("LLM_BASE_URL", "http://example.com/v1")
    with pytest.raises(groq_client.GroqError, match="https"):
        groq_client._endpoint("gemini")


def test_endpoint_allows_https_and_local_http(monkeypatch):
    monkeypatch.setenv("LLM_BASE_URL", "https://proxy.example.com/v1/")
    assert groq_client._endpoint("gemini") == "https://proxy.example.com/v1/chat/completions"
    monkeypatch.setenv("LLM_BASE_URL", "http://localhost:8080/v1")
    assert groq_client._endpoint("gemini") == "http://localhost:8080/v1/chat/completions"
