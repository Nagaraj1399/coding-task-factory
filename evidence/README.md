# Verification Evidence Directory (`evidence/`)

This directory stores verifiable, reproducible run artifacts produced during Harbor `0.25.*` linting, `nop` / `oracle` validation, mutation testing, and manual failure triage for the **Coding Task Factory** (`pallets/click` @ `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`).

The dashboard (**Harbor Inspector** and **Hardening Suite → Pipeline Evidence Artifacts**) reads files directly from `evidence/` and `tasks/evidence/` — it never fabricates evidence when files are missing.

---

## Directory Layout

```text
evidence/
├── README.md                          # This guide
├── rewards.json                       # Machine-readable per-task nop & oracle reward summary
├── rewards.md                         # Human-readable rewards & test count summary table
├── failure_cases_and_fixes.md         # Transparent log of failed runs, root causes, and manual fixes
└── <feature_id>/
    ├── lint.txt                       # Raw output from `harbor lint tasks/<feature_id>`
    ├── harbor_nop.log                 # Full output from `harbor run --path tasks/<feature_id> --agent nop`
    ├── harbor_oracle.log              # Full output from `harbor run --path tasks/<feature_id> --agent oracle`
    ├── validation_report.json         # Copy of Docker validation report (verdict, P2P/F2P counts, rewards)
    └── mutation_report.json           # Mutation testing results (mutants caught / total, surviving mutants)
```

---

## 1. Harbor Logs (`lint.txt`, `harbor_nop.log`, `harbor_oracle.log`)

- **`lint.txt`**: Automatically written by `pipeline/validator.py:run_harbor_lint()` when `harbor` is installed on `PATH`, or manually captured via:
  ```bash
  harbor lint tasks/<feature_id> | tee evidence/<feature_id>/lint.txt
  ```
  The only permitted advisory finding is `shared-verifier` (due to `[verifier] environment_mode = "shared"` in `task.toml`, documented in `docs/TECHNICAL.md`).
- **`harbor_nop.log`**: Output of `harbor run --path tasks/<feature_id> --agent nop`. Must show `reward = 0.0` and zero failures across all `pass_to_pass.json` baseline tests.
- **`harbor_oracle.log`**: Output of `harbor run --path tasks/<feature_id> --agent oracle`. Must show `solution/solve.sh` cleanly applying `solution/solution.patch` and `reward = 1.0`.

---

## 2. Rewards Table (`rewards.json` & `rewards.md`)

Tracks final Harbor verification scores across all 5 submitted tasks:

```json
{
  "repo_name": "pallets/click",
  "base_commit": "cf19179e8e2fd54c601378cec9e0d21bb12b6fb1",
  "tasks": {
    "<feature_id>": {
      "nop_reward": 0.0,
      "oracle_reward": 1.0,
      "feature_tests_count": 4,
      "regression_tests_count": 2434,
      "harbor_lint_clean": true
    }
  }
}
```

Reward interpretation (per `tests/compute_reward.py`):
- **`0.0` (nop)**: All `pass_to_pass` tests passed, and 0 of `fail_to_pass` tests passed on the untouched base commit.
- **`1.0` (oracle)**: All `pass_to_pass` tests passed, and 100% of `fail_to_pass` tests passed after applying `solution/solution.patch`.
- **`0.0 < r < 1.0` (partial)**: Zero `pass_to_pass` regressions, partial `fail_to_pass` pass ratio (`f2p_passed / len(f2p)`).
- **`null`**: Environment crash or missing/unparseable `/logs/verifier/reward.txt` (always marks the task `UNVERIFIED`).

---

## 3. Mutation Testing Reports (`mutation_report.json`)

Mutation testing audits the strength of `tests/test_feature_<feature_id>.py` by injecting targeted faults (flipped boolean conditions, removed validation raises, altered defaults, off-by-one splits) into `solution/solution.patch` and running `tests/test.sh` in the task container.

Expected JSON format (automatically loaded by Harbor Inspector & Variation Map):

```json
{
  "feature_id": "<feature_id>",
  "caught": 7,
  "total": 8,
  "mutants": [
    {
      "id": "M1",
      "description": "Invert conflict length threshold from > 1 to > 2",
      "status": "caught",
      "killed_by": "tests.test_feature_<feature_id>::test_..."
    }
  ]
}
```

Any surviving mutant indicates an under-specified assertion and triggers either test strengthening or documentation in `failure_cases_and_fixes.md`.

---

## 4. Failure Cases & Manual Fixes (`failure_cases_and_fixes.md`)

Real-world validation against `pallets/click` surfaced several concrete failure classes that were fixed directly in the pipeline rather than papered over:

1. **Upstream Skips & Xfails Penalizing Valid Runs**: `pallets/click` at `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1` runs `2434 passed, 24 skipped, 1 xfailed` on Linux. Treating `<skipped>` JUnit nodes as neutral and removing `no_other_failures` fixed false `0.0` oracle rewards.
2. **AST vs. Parametrized Pytest Node IDs**: Static AST discovery missed parametrized cases like `tests.test_options::test_flag[True]`. Replaced with live container `pytest --junitxml=/tmp/base.xml` discovery and exact `<classname>::<name>` matching.
3. **Harbor 0.25 Schema Compliance**: Upgraded `task.toml` from `version = "1.0"` to `schema_version = "1.4"` with `[task]`, `[environment] build_timeout_sec = 900`, and `[verifier] environment_mode = "shared"` (removing deprecated `reward_path`) so `harbor lint` passes with only the expected `shared-verifier` advisory.
4. **Checkout Drift Prevention**: Enforced exact `git -C <repo_root> rev-parse HEAD == base_commit` in `ClickAdapter.summarize()` and pinned `pytest==9.2.0` in `environment/Dockerfile`.

When generating a new 5-task submission batch, append any task-specific self-healing retries, surviving mutants, or manual patch/test adjustments to `evidence/failure_cases_and_fixes.md` so reviewers have a complete audit trail.
