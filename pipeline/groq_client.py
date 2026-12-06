"""Chat client for OpenAI-compatible model APIs (Gemini or Groq).

The module keeps its historical name and the ``GroqError`` / ``call_chat`` API so
existing callers and tests keep working, but the provider is now chosen from the
environment:

* ``LLM_PROVIDER``   - ``gemini`` or ``groq``. If unset, Gemini is used when
  ``GEMINI_API_KEY`` is set, otherwise Groq.
* ``GEMINI_API_KEY`` / ``GROQ_API_KEY`` - the provider's key. ``LLM_API_KEY``
  overrides both.
* ``LLM_MODEL``      - model id; overrides the model passed by callers.
* ``LLM_BASE_URL``   - optional custom OpenAI-compatible base URL.
"""
from __future__ import annotations

import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

PROVIDERS: dict[str, dict[str, str]] = {
    "gemini": {
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai/",
        "key_env": "GEMINI_API_KEY",
        "default_model": "gemini-3.8-flash",
    },
    "groq": {
        "base_url": "https://api.groq.com/openai/v1/",
        "key_env": "GROQ_API_KEY",
        "default_model": "openai/gpt-oss-120b",
    },
}

# Kept for backwards compatibility with older imports.
GROQ_API_URL = PROVIDERS["groq"]["base_url"] + "chat/completions"

RATE_LIMIT_DEFAULT_WAIT_SEC = 20.0
RATE_LIMIT_MAX_WAIT_SEC = 90.0
OVERLOAD_BASE_WAIT_SEC = 15.0
DEFAULT_TIMEOUT_SEC = 300


class GroqError(Exception):
    """Raised when model API calls fail or return persistently invalid JSON."""


def resolve_provider() -> str:
    explicit = os.environ.get("LLM_PROVIDER", "").strip().lower()
    if explicit:
        if explicit not in PROVIDERS:
            raise GroqError(f"Unknown LLM_PROVIDER '{explicit}'. Use one of: {', '.join(PROVIDERS)}.")
        return explicit
    if os.environ.get("GEMINI_API_KEY", "").strip():
        return "gemini"
    return "groq"


def resolve_model(model: str | None, provider: str) -> str:
    """Pick the model id: LLM_MODEL wins, then the caller's model if it suits the provider."""
    env_model = os.environ.get("LLM_MODEL", "").strip()
    if env_model:
        return env_model
    default = PROVIDERS[provider]["default_model"]
    if not model:
        return default
    # Groq-style ids ("vendor/model") are not Gemini models; fall back to the Gemini default.
    if provider == "gemini" and "/" in model:
        return default
    return model


def _api_key(provider: str) -> str:
    key = os.environ.get("LLM_API_KEY", "").strip() or os.environ.get(PROVIDERS[provider]["key_env"], "").strip()
    if not key:
        raise GroqError(
            f"{PROVIDERS[provider]['key_env']} environment variable is not set "
            f"(provider '{provider}'). Export your API key and retry."
        )
    return key


def _endpoint(provider: str) -> str:
    """Chat-completions URL. LLM_BASE_URL may override it, but only with https (or http to localhost)."""
    base = os.environ.get("LLM_BASE_URL", "").strip() or PROVIDERS[provider]["base_url"]
    parsed = urllib.parse.urlparse(base)
    local = parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    if parsed.scheme != "https" and not (parsed.scheme == "http" and local):
        raise GroqError(f"LLM_BASE_URL must use https (got {parsed.scheme or 'no'} scheme).")
    return base.rstrip("/") + "/chat/completions"


def _strip_json_fences(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def extract_json_text(text: str) -> str:
    """Return the JSON object in a model reply, tolerating code fences and surrounding prose."""
    cleaned = _strip_json_fences(text)
    try:
        json.loads(cleaned)
        return cleaned
    except json.JSONDecodeError:
        pass
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        candidate = cleaned[start : end + 1]
        json.loads(candidate)  # raises JSONDecodeError if still invalid
        return candidate
    raise json.JSONDecodeError("No JSON object found in model reply", cleaned, 0)


def _rate_limit_wait(err_body: str, headers) -> float:
    retry_after = None
    try:
        retry_after = headers.get("Retry-After") if headers is not None else None
    except Exception:
        retry_after = None
    if retry_after:
        try:
            return min(float(retry_after), RATE_LIMIT_MAX_WAIT_SEC)
        except ValueError:
            pass
    match = re.search(r"(?:try again in|retry in|retryDelay\"?:\s*\"?)\s*([0-9]+(?:\.[0-9]+)?)\s*(ms|s)?", err_body, re.IGNORECASE)
    if match:
        value = float(match.group(1))
        if (match.group(2) or "s").lower() == "ms":
            value /= 1000.0
        return min(max(value, 1.0) + 1.0, RATE_LIMIT_MAX_WAIT_SEC)
    return RATE_LIMIT_DEFAULT_WAIT_SEC


def call_chat(
    messages: list[dict],
    model: str | None = None,
    response_format_json: bool = True,
    max_retries: int = 3,
    max_rate_limit_waits: int = 8,
    timeout_sec: int | None = None,
) -> str:
    provider = resolve_provider()
    api_key = _api_key(provider)
    effective_model = resolve_model(model, provider)
    if timeout_sec is None:
        try:
            timeout_sec = int(os.environ.get("LLM_TIMEOUT_SEC", "") or DEFAULT_TIMEOUT_SEC)
        except ValueError:
            timeout_sec = DEFAULT_TIMEOUT_SEC

    body: dict = {
        "model": effective_model,
        "messages": messages,
        "temperature": 0.2,
    }
    # Groq supports JSON mode; for Gemini the prompt asks for JSON and the reply is parsed.
    if response_format_json and provider == "groq":
        body["response_format"] = {"type": "json_object"}
    reasoning_effort = os.environ.get("LLM_REASONING_EFFORT", "").strip()
    if reasoning_effort:
        body["reasoning_effort"] = reasoning_effort

    payload_bytes = json.dumps(body).encode("utf-8")
    url = _endpoint(provider)
    last_error = f"Unknown {provider} error"
    attempt = 0
    rate_waits = 0

    while attempt < max_retries:
        req = urllib.request.Request(
            url,
            data=payload_bytes,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "User-Agent": "coding-task-factory/1.0",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:  # noqa: S310 - scheme checked in _endpoint
                status = getattr(resp, "status", 200)
                raw_body = resp.read().decode("utf-8")
                if status < 200 or status >= 300:
                    raise GroqError(f"HTTP {status}: {raw_body[:240]}")

            parsed = json.loads(raw_body)
            content = parsed["choices"][0]["message"]["content"] or ""

            if response_format_json:
                try:
                    return extract_json_text(content)
                except json.JSONDecodeError as exc:
                    last_error = f"Invalid JSON response from model: {content[:240]} ({exc})"
            else:
                return content

        except urllib.error.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="replace")[:600]
            except Exception:
                err_body = str(exc.reason)
            last_error = f"HTTP {exc.code}: {err_body[:240]}"
            if exc.code == 429 and rate_waits < max_rate_limit_waits:
                rate_waits += 1
                time.sleep(_rate_limit_wait(err_body, getattr(exc, "headers", None)))
                continue  # a rate-limit wait does not use up a retry attempt
            if exc.code in (502, 503, 504) and rate_waits < max_rate_limit_waits:
                # The provider is overloaded ("high demand") or briefly down: back off for longer.
                rate_waits += 1
                wait = min(OVERLOAD_BASE_WAIT_SEC * rate_waits, RATE_LIMIT_MAX_WAIT_SEC)
                print(f"{provider} is busy (HTTP {exc.code}); waiting {wait:.0f}s before retrying...", file=sys.stderr)
                time.sleep(wait)
                continue
            if exc.code == 413:
                raise GroqError(
                    f"{provider} rejected the request as too large ({last_error}). The prompt exceeds this "
                    "model's per-request or per-minute token limit; use Gemini (set GEMINI_API_KEY) or a paid plan."
                ) from exc
            # Do not retry deterministic 4xx client/auth errors.
            if 400 <= exc.code < 500:
                raise GroqError(f"{provider.capitalize()} client error ({last_error})") from exc
        except TimeoutError as exc:
            last_error = (
                f"no reply within {timeout_sec}s ({exc}). Raise LLM_TIMEOUT_SEC, set LLM_REASONING_EFFORT=low, "
                "or try a faster model with --model"
            )
            print(f"{provider} did not reply within {timeout_sec}s; retrying...", file=sys.stderr)
        except (urllib.error.URLError, json.JSONDecodeError, KeyError, IndexError) as exc:
            last_error = f"{type(exc).__name__}: {exc}"

        attempt += 1
        if attempt < max_retries:
            time.sleep(min(0.5 * (2 ** (attempt - 1)), 8.0))

    raise GroqError(f"{provider.capitalize()} request failed after {max_retries} attempts: {last_error}")
