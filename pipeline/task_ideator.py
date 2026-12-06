from __future__ import annotations

import json
import re

import groq_client
from repo_analyzer import RepoSummary


class TaskScopeError(ValueError):
    """Raised when a proposed task violates Innodata Track 1 task scope rules."""


_BUG_FIX_PATTERNS = (
    re.compile(r"\bbug\s*fix(?:es|ing)?\b", re.IGNORECASE),
    re.compile(r"\bfix(?:es|ing)?\s+(?:a\s+|the\s+)?(?:bug|crash|defect|regression|broken|issue\s*#?\d*)\b", re.IGNORECASE),
    re.compile(r"\bhotfix\b", re.IGNORECASE),
    re.compile(r"\bpatch\s+(?:a\s+|the\s+)?(?:bug|crash|regression)\b", re.IGNORECASE),
    re.compile(r"\brepair\s+(?:a\s+|the\s+)?(?:broken|failing)\b", re.IGNORECASE),
)

_SECURITY_EXPLOIT_PATTERNS = (
    re.compile(r"\b(?:exploit|exploitation|shellcode|backdoor|rootkit|keylogger)\b", re.IGNORECASE),
    re.compile(r"\b(?:sql\s+injection|command\s+injection|code\s+injection|xss|csrf|ssrf)\b", re.IGNORECASE),
    re.compile(r"\b(?:privilege\s+escalation|arbitrary\s+code\s+execution|remote\s+code\s+execution|\brce\b)\b", re.IGNORECASE),
    re.compile(r"\b(?:bypass\s+auth|bypass\s+security|cve-\d{4}-\d+)\b", re.IGNORECASE),
)

_NETWORK_OR_CREDENTIAL_PATTERNS = (
    re.compile(r"https?://", re.IGNORECASE),
    re.compile(r"\b(?:requests\.(?:get|post|put|delete|request)|urllib\.request|http\.client|aiohttp|httpx)\b", re.IGNORECASE),
    re.compile(r"\b(?:socket\.connect|websocket|live\s+network|internet\s+access|remote\s+api|external\s+api)\b", re.IGNORECASE),
    re.compile(r"\b(?:api[_\s-]?key|access[_\s-]?token|secret[_\s-]?key|client[_\s-]?secret|oauth\s+token|credentials?)\b", re.IGNORECASE),
)


def _normalize_text(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def _spec_text_blob(spec: dict) -> str:
    parts: list[str] = [
        str(spec.get("feature_id", "")),
        str(spec.get("title", "")),
        str(spec.get("varies_axis", "")),
        str(spec.get("context", "")),
        str(spec.get("regression_risk_notes", "")),
    ]
    for field in ("requirements", "acceptance_criteria", "feature_test_ideas", "public_api_signatures"):
        val = spec.get(field)
        if isinstance(val, list):
            parts.extend(str(item) for item in val)
        elif isinstance(val, str):
            parts.append(val)
    return "\n".join(parts)


def validate_task_scope(spec: dict, summary: RepoSummary | None = None) -> None:
    """Enforce Track 1 scope rules on a proposed task specification.

    Rules enforced:
    1. New features or intentional behaviour changes only (NO bug fixes).
    2. NO security exploits or vulnerability payloads.
    3. NO network calls or credentials in tests or requirements.
    4. Must NOT duplicate an already-covered feature area in upstream pallets/click.
    """
    blob = _spec_text_blob(spec)
    title_and_axis = f"{spec.get('title', '')} {spec.get('varies_axis', '')}"

    for pat in _BUG_FIX_PATTERNS:
        match = pat.search(blob)
        if match:
            raise TaskScopeError(
                f"Task scope violation (bug fix prohibited; new features or behaviour changes only): matched '{match.group(0)}'."
            )

    for pat in _SECURITY_EXPLOIT_PATTERNS:
        match = pat.search(blob)
        if match:
            raise TaskScopeError(
                f"Task scope violation (security exploits prohibited): matched '{match.group(0)}'."
            )

    for pat in _NETWORK_OR_CREDENTIAL_PATTERNS:
        match = pat.search(blob)
        if match:
            raise TaskScopeError(
                f"Task scope violation (network or credential use prohibited in tests/spec): matched '{match.group(0)}'."
            )

    covered_areas = list(getattr(summary, "covered_feature_areas", []) or []) if summary is not None else []
    norm_title = _normalize_text(title_and_axis)
    if norm_title and covered_areas:
        title_tokens = set(norm_title.split())
        for area in covered_areas:
            area_head = area.split("(")[0].strip()
            norm_area = _normalize_text(area_head)
            if not norm_area:
                continue
            area_tokens = {tok for tok in norm_area.split() if len(tok) > 2}
            if norm_area in norm_title or (
                len(area_tokens) >= 3 and area_tokens.issubset(title_tokens)
            ):
                raise TaskScopeError(
                    f"Task scope violation (feature already exists upstream): overlaps with covered area '{area}'."
                )


IDEATOR_AST_CHAR_BUDGET = 3000
MAX_SYMBOLS_PER_KIND = 12
MAX_TEST_FILES_LISTED = 25

_AST_LINE_RE = re.compile(r"^(?P<path>[^:]+):\s*(?P<rest>.*)$")
_AST_GROUP_RE = re.compile(r"(classes|functions)=\[([^\]]*)\]")


def _top_level_items(group: str) -> list[str]:
    """Split 'A(x, y), B, f' into ['A(x, y)', 'B', 'f'], ignoring commas inside parentheses."""
    items, depth, current = [], 0, ""
    for ch in group:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth = max(0, depth - 1)
        elif ch == "," and depth == 0:
            items.append(current.strip())
            current = ""
            continue
        current += ch
    if current.strip():
        items.append(current.strip())
    return items


def normalize_feature_id(raw: str) -> str:
    """Lower snake_case, ASCII only, at most 60 characters (used for folder and test file names)."""
    slug = re.sub(r"[^a-z0-9]+", "_", raw.lower()).strip("_")
    return (slug[:60].rstrip("_") or "feature")


def compact_ast_overview(lines: list[str], budget_chars: int = IDEATOR_AST_CHAR_BUDGET) -> str:
    """Public classes and functions per module, capped so the prompt stays small."""
    out: list[str] = []
    used = 0
    for line in lines:
        m = _AST_LINE_RE.match(line)
        if not m:
            continue
        groups = []
        for kind, names in _AST_GROUP_RE.findall(m.group("rest")):
            public = list(dict.fromkeys(
                item for item in _top_level_items(names)
                if item and not item.split("(")[0].startswith("_")
            ))
            if public:
                extra = f" (+{len(public) - MAX_SYMBOLS_PER_KIND} more)" if len(public) > MAX_SYMBOLS_PER_KIND else ""
                groups.append(f"{kind}: {', '.join(public[:MAX_SYMBOLS_PER_KIND])}{extra}")
        if not groups:
            continue
        entry = f"- {m.group('path')}: {'; '.join(groups)}"
        if used + len(entry) > budget_chars:
            out.append("- ... (more modules omitted)")
            break
        out.append(entry)
        used += len(entry)
    return "\n".join(out) or "- (none)"


def _call_groq(messages: list[dict], model: str | None = None) -> str:
    return groq_client.call_chat(
        messages=messages,
        model=model,
        response_format_json=True,
    )


def propose_task(
    summary: RepoSummary,
    used_axes: list[str],
    model: str | None = None,
) -> dict:
    axes_block = "\n".join(f"- {axis}" for axis in used_axes) or "- (none)"
    ast_block = compact_ast_overview(list(getattr(summary, "ast_overview", []) or []))
    covered_areas = getattr(summary, "covered_feature_areas", []) or []
    covered_block = "\n".join(f"- {area}" for area in covered_areas) or "- (none)"

    existing_tests = getattr(summary, "existing_tests", {}) or {}
    if existing_tests:
        test_lines = [
            f"- {path}: {len(names)} tests"
            for path, names in sorted(existing_tests.items())[:MAX_TEST_FILES_LISTED]
        ]
        if len(existing_tests) > MAX_TEST_FILES_LISTED:
            test_lines.append(f"- ... and {len(existing_tests) - MAX_TEST_FILES_LISTED} more test files")
        tests_block = "\n".join(test_lines)
    else:
        tests_block = "- (none)"

    repo_label = getattr(summary, "repo_name", "") or summary.repo_root
    prompt = (
        f"Target repository: {repo_label} (root={summary.repo_root}, package={summary.package_dir})\n"
        f"AST overview:\n{ast_block}\n\n"
        f"Existing test files:\n{tests_block}\n\n"
        f"Already-covered upstream feature areas (MUST NOT propose any of these):\n{covered_block}\n\n"
        f"Variation axes already used in this batch (choose a clearly different part of the library, not a reworded variant):\n{axes_block}\n\n"
        "STRICT SCOPE RULES (mandatory):\n"
        "1. Propose NEW features or intentional behaviour changes ONLY.\n"
        "2. NO bug fixes, crash patches, or regression fixes.\n"
        "3. NO security exploits, vulnerability proofs-of-concept, or auth bypasses.\n"
        "4. NO network calls, HTTP requests, sockets, API keys, or credentials in tests or implementation.\n"
        "5. The feature MUST NOT already exist in upstream pallets/click.\n"
        "6. ONE small, self-contained feature (not two combined): implementable in roughly 20-80 lines "
        "across one or two source files, testable with 3-6 offline pytest tests.\n"
        "7. feature_id is short snake_case naming the area and capability (e.g. <area>_<capability>); "
        "varies_axis is a short kebab-case label of 2-5 words (e.g. <area>-<behaviour>).\n\n"
        "Propose one distinct feature task as strict JSON with keys: "
        "feature_id, title, context (str), varies_axis, requirements (list[str]), "
        "acceptance_criteria (list[str]), public_api_signatures (list[str]), "
        "feature_test_ideas (list[str]), regression_risk_notes (str)."
    )
    raw = _call_groq(
        messages=[
            {
                "role": "system",
                "content": (
                    "You propose non-overlapping, net-new coding benchmark feature tasks in strict JSON. "
                    "Never propose bug fixes, security exploits, network/credential tests, or features "
                    "that already exist in the target repository."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        model=model,
    )
    spec = json.loads(raw)
    spec["feature_id"] = normalize_feature_id(str(spec.get("feature_id", "")) or str(spec.get("title", "feature")))
    validate_task_scope(spec, summary=summary)
    return spec
