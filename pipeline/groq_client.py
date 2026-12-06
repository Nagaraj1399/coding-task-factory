from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request


GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"


class GroqError(Exception):
    """Raised when Groq API calls fail or return persistently invalid JSON."""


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


def call_chat(
    messages: list[dict],
    model: str = "openai/gpt-oss-120b",
    response_format_json: bool = True,
    max_retries: int = 3,
) -> str:
    api_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not api_key:
        raise GroqError("GROQ_API_KEY environment variable is not set.")

    body: dict = {
        "model": model,
        "messages": messages,
        "temperature": 0.2,
    }
    if response_format_json:
        body["response_format"] = {"type": "json_object"}

    payload_bytes = json.dumps(body).encode("utf-8")
    last_error = "Unknown Groq error"

    for attempt in range(max_retries):
        req = urllib.request.Request(
            GROQ_API_URL,
            data=payload_bytes,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "User-Agent": "coding-task-factory/1.0",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                status = getattr(resp, "status", 200)
                raw_body = resp.read().decode("utf-8")
                if status < 200 or status >= 300:
                    raise GroqError(f"HTTP {status}: {raw_body[:240]}")

            parsed = json.loads(raw_body)
            content = parsed["choices"][0]["message"]["content"]

            if response_format_json:
                repaired = _strip_json_fences(content)
                try:
                    json.loads(repaired)
                    return repaired
                except json.JSONDecodeError as exc:
                    snippet = content[:240]
                    last_error = f"Invalid JSON response from model: {snippet} ({exc})"
            else:
                return content

        except urllib.error.HTTPError as exc:
            err_body = ""
            try:
                err_body = exc.read().decode("utf-8", errors="replace")[:240]
            except Exception:
                err_body = str(exc.reason)
            last_error = f"HTTP {exc.code}: {err_body}"
            # Do not retry deterministic 4xx client/auth errors (except 429 rate-limit)
            if 400 <= exc.code < 500 and exc.code != 429:
                raise GroqError(f"Groq client error ({last_error})") from exc
        except (urllib.error.URLError, json.JSONDecodeError, KeyError, IndexError, TimeoutError) as exc:
            last_error = f"{type(exc).__name__}: {exc}"

        if attempt < max_retries - 1:
            delay = min(0.5 * (2 ** attempt), 8.0)
            time.sleep(delay)

    raise GroqError(f"Groq request failed after {max_retries} attempts: {last_error}")
