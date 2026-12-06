#!/usr/bin/env python3
"""Compute Harbor 0.25 partial float reward from pytest JUnit XML results (offline, stdlib-only)."""
from __future__ import annotations

import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET


def _load_node_ids(path: Path) -> list[str]:
    if not path.is_file():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    return [str(x) for x in data] if isinstance(data, list) else []


def _parse_junit(xml_path: Path) -> tuple[set[str], set[str]]:
    """Return (passed_keys, failed_keys) using exact '<classname>::<name>' keys.

    Skipped and xfailed test cases (<skipped>) are neutral: neither pass nor fail.
    Only <failure> and <error> elements count as failures.
    """
    passed: set[str] = set()
    failed: set[str] = set()
    if not xml_path.is_file():
        return passed, failed

    tree = ET.parse(xml_path)
    root = tree.getroot()
    for tc in root.iter("testcase"):
        name = tc.attrib.get("name", "")
        classname = tc.attrib.get("classname", "")
        key = f"{classname}::{name}" if classname else name

        if tc.find("failure") is not None or tc.find("error") is not None:
            failed.add(key)
        elif tc.find("skipped") is not None:
            # Skipped and xfailed tests are neutral (neither pass nor fail).
            continue
        else:
            passed.add(key)
    return passed, failed


def compute_reward(
    junit_xml: Path,
    fail_to_pass_json: Path,
    pass_to_pass_json: Path,
    reward_path: Path,
) -> float:
    passed, failed = _parse_junit(junit_xml)
    f2p = _load_node_ids(fail_to_pass_json)
    p2p = _load_node_ids(pass_to_pass_json)

    if any(nid in failed for nid in p2p):
        reward = 0.0
    elif not f2p:
        reward = 0.0
    else:
        f2p_passed = sum(1 for nid in f2p if nid in passed)
        reward = float(f2p_passed) / float(len(f2p))

    reward_path.parent.mkdir(parents=True, exist_ok=True)
    reward_path.write_text(f"{reward}\n", encoding="utf-8")
    return reward


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    junit_xml = Path(args[0]) if len(args) > 0 else Path("/tmp/pytest-results.xml")
    f2p_path = Path(args[1]) if len(args) > 1 else Path("/tests/fail_to_pass.json")
    p2p_path = Path(args[2]) if len(args) > 2 else Path("/tests/pass_to_pass.json")
    reward_path = Path(args[3]) if len(args) > 3 else Path("/logs/verifier/reward.txt")

    compute_reward(junit_xml, f2p_path, p2p_path, reward_path)
    # Always exit 0 after writing the reward file; Harbor reads reward.txt, not exit code.
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
