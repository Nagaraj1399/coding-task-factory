from __future__ import annotations

import json

import groq_client
from repo_analyzer import RepoSummary


def _call_groq(messages: list[dict], model: str = "openai/gpt-oss-120b") -> str:
    return groq_client.call_chat(
        messages=messages,
        model=model,
        response_format_json=True,
    )


def propose_task(
    summary: RepoSummary,
    used_axes: list[str],
    model: str = "openai/gpt-oss-120b",
) -> dict:
    axes_block = "\n".join(f"- {axis}" for axis in used_axes) or "- (none)"
    ast_block = "\n".join(getattr(summary, "ast_overview", []))
    prompt = (
        f"Target repository: {summary.repo_root} (package={summary.package_dir})\n"
        f"AST overview:\n{ast_block}\n\n"
        f"Already used variation axes (do NOT repeat):\n{axes_block}\n\n"
        "Propose one distinct feature task as strict JSON with keys: "
        "feature_id, title, varies_axis, requirements (list[str]), "
        "acceptance_criteria (list[str]), feature_test_ideas (list[str]), "
        "regression_risk_notes (str)."
    )
    raw = _call_groq(
        messages=[
            {
                "role": "system",
                "content": "You propose non-overlapping coding benchmark tasks in strict JSON.",
            },
            {"role": "user", "content": prompt},
        ],
        model=model,
    )
    return json.loads(raw)
