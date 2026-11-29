from __future__ import annotations

import argparse
import json
from pathlib import Path
import sys
from typing import Sequence

import batch
from batch import BatchResult, DockerUnavailableError, VariationExhaustedError, run_batch
from groq_client import GroqError
from ictf_config import ConfigError, PipelineConfig, load_config


def run_pipeline(config: PipelineConfig) -> BatchResult:
    return run_batch(config)


def format_summary_table(result: BatchResult) -> str:
    headers = ("feature_id", "varies_axis", "verified", "attempts")
    rows = [
        (
            task.feature_id,
            task.varies_axis,
            "PASS" if task.verified else "UNVERIFIED",
            str(task.attempts_used),
        )
        for task in result.tasks
    ]
    widths = [
        max(len(headers[i]), *(len(row[i]) for row in rows)) if rows else len(headers[i])
        for i in range(4)
    ]

    def fmt_row(cols: tuple[str, ...]) -> str:
        return " | ".join(col.ljust(widths[i]) for i, col in enumerate(cols))

    sep = "-+-".join("-" * w for w in widths)
    lines = [fmt_row(headers), sep]
    lines.extend(fmt_row(row) for row in rows)
    return "\n".join(lines)


def write_tasks_jsonl(result: BatchResult, out_dir: str) -> Path:
    out_path = Path(out_dir)
    out_path.mkdir(parents=True, exist_ok=True)
    jsonl_path = out_path / "tasks.jsonl"
    records = [
        json.dumps(
            {
                "feature_id": t.feature_id,
                "varies_axis": t.varies_axis,
                "verified": t.verified,
                "status": "PASS" if t.verified else "UNVERIFIED",
                "attempts_used": t.attempts_used,
                "task_dir": t.task_dir,
            }
        )
        for t in result.tasks
    ]
    jsonl_path.write_text("\n".join(records) + ("\n" if records else ""), encoding="utf-8")
    return jsonl_path


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="ictf",
        description="Coding Task Factory — Harbor benchmark generator and validator.",
    )
    sub = parser.add_subparsers(dest="command", required=True)
    gen = sub.add_parser("generate", help="Generate and validate a batch of Harbor tasks.")
    gen.add_argument("--config", help="Path to pipeline TOML configuration file.")
    gen.add_argument("--repo", help="Path to target git repository.")
    gen.add_argument("--package-dir", default="shelfkeeper", help="Package directory relative to repo root.")
    gen.add_argument("--test-dir", default="tests", help="Test directory relative to repo root.")
    gen.add_argument("--count", type=int, default=3, help="Number of tasks to generate.")
    gen.add_argument("--out", default="tasks", help="Output directory for Harbor task folders.")
    gen.add_argument("--model", default="openai/gpt-oss-120b", help="Groq model identifier.")
    gen.add_argument("--adapter", default="shelfkeeper_demo", help="Repository adapter name.")
    gen.add_argument("--max-ideation-retries", type=int, default=3, help="Max duplicate-axis retries.")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)

    if args.command == "generate":
        if not args.config and not args.repo:
            parser.error("generate requires either --config PATH or --repo PATH")

        try:
            if args.config:
                config = load_config(args.config)
            else:
                if not Path(args.repo).is_dir():
                    raise ConfigError(f"repo_root not found: {args.repo}")
                config = PipelineConfig(
                    repo_root=args.repo,
                    package_dir=args.package_dir,
                    test_dir=args.test_dir,
                    task_count=args.count,
                    model=args.model,
                    out_dir=args.out,
                    max_ideation_retries=args.max_ideation_retries,
                    adapter=args.adapter,
                )

            if batch.ensure_docker_available() is False:
                raise DockerUnavailableError(
                    "Docker daemon is unavailable. Install and start Docker before running generate."
                )

            result = run_pipeline(config)
            write_tasks_jsonl(result, config.out_dir)
            print(format_summary_table(result))
            return 0
        except (ConfigError, VariationExhaustedError, GroqError, DockerUnavailableError, ValueError) as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 1

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
