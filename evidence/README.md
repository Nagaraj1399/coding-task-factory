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

`scripts/mutation_test.py` checks how strong each task's feature tests are. It applies the reference
`solution/solution.patch` to a clean click checkout, makes small faults in the added lines (flipped
comparisons, `and`↔`or`, `True`↔`False`, negated `if`, `return None`, `raise` → `pass`) and reruns the
graded tests from `fail_to_pass.json`. A mutant is caught when at least one of them fails. It runs
locally with the click virtual environment; Docker and the model are not needed.

```bash
python scripts/mutation_test.py --repo ./click --tasks tasks --evidence evidence
```

Report format (read by the dashboard):

```json
{
  "feature_id": "<feature_id>",
  "graded_tests": 5,
  "reference_failing_feature_tests": [],
  "total": 5,
  "caught": 4,
  "survived": 1,
  "score": 0.8,
  "mutants": [
    {"id": 1, "file": "src/click/types.py", "operator": "negate-if",
     "original": "if ext not in allowed:", "mutated": "if not (ext not in allowed):",
     "caught": true, "detail": "FAILED tests/test_feature_x.py::test_rejects_bad_extension"}
  ]
}
```

`evidence/mutation_summary.md` has the table for all tasks. A non-empty
`reference_failing_feature_tests` means the reference fails part of its own test file, so that
behaviour is not graded. The validator now rejects such tasks.

---

## 4. Failure Cases & Manual Fixes (`failure_cases_and_fixes.md`)

Real-world validation against `pallets/click` surfaced several concrete failure classes that were fixed directly in the pipeline rather than papered over:

1. **Upstream Skips & Xfails Penalizing Valid Runs**: `pallets/click` at `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1` runs `2434 passed, 24 skipped, 1 xfailed` on Linux. Treating `<skipped>` JUnit nodes as neutral and removing `no_other_failures` fixed false `0.0` oracle rewards.
2. **AST vs. Parametrized Pytest Node IDs**: Static AST discovery missed parametrized cases like `tests.test_options::test_flag[True]`. Replaced with live container `pytest --junitxml=/tmp/base.xml` discovery and exact `<classname>::<name>` matching.
3. **Harbor 0.25 Schema Compliance**: Upgraded `task.toml` from `version = "1.0"` to `schema_version = "1.4"` with `[task]`, `[environment] build_timeout_sec = 900`, and `[verifier] environment_mode = "shared"` (removing deprecated `reward_path`) so `harbor lint` passes with only the expected `shared-verifier` advisory.
4. **Checkout Drift Prevention**: Enforced exact `git -C <repo_root> rev-parse HEAD == base_commit` in `ClickAdapter.summarize()` and pinned `pytest==9.2.0` in `environment/Dockerfile`.
5. **Oracle 1.0 hiding ungraded behaviour**: Mutation testing showed 3 tasks that passed Harbor (nop 0.0, oracle 1.0) while their reference failed some of their own feature tests (a `NameError` on the error path in two, a wrong command name in the third). The validator had dropped those tests from `fail_to_pass.json`. It now rejects any task whose reference fails a feature test, and the 3 tasks are kept in `failure_cases/run5_reference_fails_own_tests/`.

When generating a new 5-task submission batch, append any task-specific self-healing retries, surviving mutants, or manual patch/test adjustments to `evidence/failure_cases_and_fixes.md` so reviewers have a complete audit trail.
