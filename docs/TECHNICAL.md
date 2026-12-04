# Coding Task Factory — Technical Architecture (Harbor 0.25 / Track 1)

## Target Repository & Commit Pinning

All Track 1 benchmark tasks target `pallets/click` pinned to the full 40-character base commit:

- **Repository**: `https://github.com/pallets/click`
- **Base commit**: `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`
- **License**: `BSD-3-Clause`
- **Container test runner**: `pytest==9.2.0` (pinned in `environment/Dockerfile`)

`ClickAdapter.summarize()` executes `git -C <repo_root> rev-parse HEAD` and raises `ConfigError` if the local checkout does not exactly match `base_commit`, prompting the user to run `git -C <repo_root> checkout <base_commit>`.

## Why `[verifier] environment_mode = "shared"`

In `task.toml` (`schema_version = "1.4"`), `[verifier]` is explicitly configured with:

```toml
[verifier]
timeout_sec = 300
environment_mode = "shared"
```

### Rationale

Under Harbor 0.25, coding agents edit the repository directly inside `/app` in the task container. The verifier must execute `tests/test.sh` against that exact modified `/app` working tree (with the agent's edits in place) after copying `/tests/test_feature_<feature_id>.py` into `/app/tests/`.

If `environment_mode` were isolated rather than `"shared"`, the verifier container would see a fresh untouched checkout of `/app` and would be unable to observe the agent's code changes. Because Harbor's linter flags `shared-verifier` as an informational/advisory check whenever `environment_mode = "shared"` is enabled, **`shared-verifier` is the sole permitted remaining `harbor lint` finding**. All other lint findings fail the lint check and are recorded under `<out_dir>/evidence/<feature_id>/lint.txt`.

## Real Test Discovery (`pass_to_pass.json` & `fail_to_pass.json`)

Test lists are derived strictly from live Docker container executions rather than static AST parsing:

1. **Untouched base run**: `pytest -q -p no:cacheprovider --junitxml=/tmp/base.xml /app/tests` runs on the unmodified container image. Every test case that passes (no `<failure>`, `<error>`, or `<skipped>` element) is recorded in `tests/pass_to_pass.json` using the exact JUnit key `"<classname>::<name>"` (e.g., `"tests.test_options::test_flag[True]"`).
2. **Baseline (nop) vs. Oracle**: `tests/fail_to_pass.json` records every feature test case that fails on the untouched repo and passes once `solution/solution.patch` is applied via `cd /app && git apply /solution/solution.patch`.

## Partial Float Reward & Neutral Skip/Xfail Semantics

`tests/compute_reward.py` parses pytest JUnit XML using exact `"<classname>::<name>"` keys:

- `<failure>` and `<error>` elements count as failures.
- `<skipped>` elements (covering both `@pytest.mark.skip` and `@pytest.mark.xfail`) are **neutral** — neither pass nor fail.
- If **any** `pass_to_pass` test failed, reward is `0.0`.
- Otherwise, `reward = (fail_to_pass tests passed) / (total fail_to_pass tests)` written as a float (e.g. `1.0`, `0.5`, `0.0`) to `/logs/verifier/reward.txt`.
- `compute_reward.py` always exits `0` after writing `/logs/verifier/reward.txt` because Harbor reads the reward file rather than the script exit code.

## Verification Gate

In `pipeline/validator.py`, `reward.txt` is parsed as a finite float (`None` / JSON `null` indicates an environment crash and marks the task `UNVERIFIED`). A task is `VERIFIED` if and only if:

1. Oracle trial `reward == 1.0`
2. Baseline (nop) trial `reward == 0.0`
3. Every test in `pass_to_pass.json` passed during the baseline run
4. If `harbor` CLI is on `PATH`, `harbor lint` reports no findings other than `shared-verifier`.
