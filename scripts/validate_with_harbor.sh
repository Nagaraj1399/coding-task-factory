#!/usr/bin/env bash
# Run Harbor's official nop and oracle agents on every generated task and record the evidence.
#
# Usage: bash scripts/validate_with_harbor.sh [tasks_dir] [evidence_dir]
#   tasks_dir     folder with generated task packages (default: tasks)
#   evidence_dir  where logs and the rewards table go  (default: evidence)
#
# For each task this writes <evidence_dir>/<task>/harbor_nop.log, harbor_oracle.log and the
# result.json files, then <evidence_dir>/rewards.md and rewards.json. A task passes when
# nop scores 0.0 and oracle scores 1.0. Requires Docker and harbor==0.25.*.
set -uo pipefail

TASKS_DIR="${1:-tasks}"
EVIDENCE_DIR="${2:-evidence}"
OUT_DIR="${HARBOR_OUT_DIR:-harbor_out}"

command -v harbor >/dev/null 2>&1 || { echo "harbor not found. Install it: uv tool install 'harbor==0.25.*'" >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is not running. Start Docker Desktop and retry." >&2; exit 1; }

found=0
for task in "$TASKS_DIR"/*/; do
  [ -f "$task/task.toml" ] || continue
  found=1
  name="$(basename "$task")"
  mkdir -p "$EVIDENCE_DIR/$name"
  for agent in nop oracle; do
    echo "== $name: harbor run -a $agent"
    run_dir="$OUT_DIR/$name/$agent"
    rm -rf "$run_dir"
    harbor run -p "$task" -a "$agent" -k 1 -o "$run_dir" --no-delete -y 2>&1 | tee "$EVIDENCE_DIR/$name/harbor_$agent.log"
    result="$(ls -t "$run_dir"/*/result.json 2>/dev/null | head -1)"
    if [ -n "$result" ]; then
      cp "$result" "$EVIDENCE_DIR/$name/harbor_${agent}_result.json"
    else
      echo "   no result.json for $name ($agent)" >&2
    fi
  done
done

if [ "$found" -eq 0 ]; then
  echo "No task folders with task.toml found in $TASKS_DIR." >&2
  exit 1
fi

python3 - "$EVIDENCE_DIR" <<'PY'
import json, sys
from pathlib import Path

evidence = Path(sys.argv[1])

def mean(path: Path):
    if not path.is_file():
        return None
    data = json.loads(path.read_text())
    for ev in data.get("stats", {}).get("evals", {}).values():
        metrics = ev.get("metrics") or []
        if metrics and metrics[0].get("mean") is not None:
            return float(metrics[0]["mean"])
    return None

rows = []
for task_dir in sorted(p for p in evidence.iterdir() if p.is_dir()):
    nop, oracle = mean(task_dir / "harbor_nop_result.json"), mean(task_dir / "harbor_oracle_result.json")
    if nop is None and oracle is None:
        continue
    ok = nop == 0.0 and oracle == 1.0
    rows.append({"task": task_dir.name, "nop": nop, "oracle": oracle, "pass": ok})

fmt = lambda v: "none" if v is None else f"{v:.1f}"
lines = ["# Harbor validation", "", "| Task | nop reward | oracle reward | Result |", "|---|---|---|---|"]
lines += [f"| {r['task']} | {fmt(r['nop'])} | {fmt(r['oracle'])} | {'PASS' if r['pass'] else 'FAIL'} |" for r in rows]
passed = sum(r["pass"] for r in rows)
lines += ["", f"{passed} of {len(rows)} tasks pass (nop 0.0 and oracle 1.0)."]
(evidence / "rewards.md").write_text("\n".join(lines) + "\n")
(evidence / "rewards.json").write_text(json.dumps(rows, indent=2) + "\n")
print("\n".join(lines))
PY
