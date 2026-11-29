# 02 — End-to-End Test Automation Prompt: Coding Task Factory

> Companion to `01-build-prompt.md`. Feed this to the same agent (or a second one) AFTER the build prompt's 5 tasks are implemented. This is a `pytest`-based suite, not Playwright — the product is a CLI/pipeline, not a web app. Goal: prove the product's actual value claim (every generated task is solvable, discriminating, and regression-isolated) with numbers an evaluator can rerun, not just "it works on my machine."

## Test stack

- `pytest` + stdlib `unittest.mock` / `monkeypatch` for fast, offline tests.
- No `responses`/`vcrpy` — stay dependency-light. Record Groq fixtures as plain JSON files under `pipeline/tests_pipeline/fixtures/groq/*.json` (one fixed sample response per scenario) and monkeypatch `urllib.request.urlopen` to return them. This matches the project's own no-SDK, stdlib-only Groq client.
- Docker-dependent tests are marked `@pytest.mark.docker` and skipped automatically when `docker info` fails (`pytest.ini`: `markers = docker: requires a running Docker daemon` + a `conftest.py` autouse skip helper).
- Live-API tests (real Groq calls, real Docker builds) are marked `@pytest.mark.live`, excluded from the default run (`pytest -m "not live"`), run explicitly and manually before any release/submission.

## Global constraints

- Every test file mirrors a module 1:1: `pipeline/tests_pipeline/test_<module>.py` for `pipeline/<module>.py`. Don't create grab-bag test files.
- No test may make a real network call or a real `docker` call unless it's marked `@pytest.mark.live` or `@pytest.mark.docker` respectively.
- Every test name states the behavior, not the method: `test_low_stock_rejects_negative_threshold`, never `test_low_stock_2`.
- Fixtures that stand in for Groq responses live in `fixtures/groq/`, named for the scenario (`task_ideation_happy_path.json`, `task_ideation_duplicate_axis.json`, `non_json_response.json`, `http_500_then_ok.json`).

## Review Focus (failure modes this suite must pin, mapped to the build prompt's own Review Focus list)

1. Malformed Groq JSON → typed `GroqError` after retries, never a bare `json.loads` traceback reaching the CLI.
2. Duplicate `varies_axis` across a batch → ideation retried, then `VariationExhaustedError` if still stuck — never two tasks silently sharing an axis.
3. An auto-generated reference that fails its own Oracle trial → summary table marks it `UNVERIFIED`, the task is still written to disk (for inspection) but `tasks.jsonl`'s `verified` field is `false`, never `true`.
4. Re-running `generate` into an existing `--out` dir is idempotent per `feature_id` (same spec regenerates cleanly) and never leaves a half-written task directory if interrupted mid-scaffold.
5. Docker absent/daemon down → CLI exits non-zero with a message naming Docker specifically, not a raw Python traceback.

---

### Suite 1: `groq_client.py` (unit, offline, fixtures only)

**File:** `pipeline/tests_pipeline/test_groq_client.py`

- `test_call_chat_happy_path_returns_content()` — fixture `task_ideation_happy_path.json`, assert the returned string equals `choices[0].message.content` from the fixture, assert exactly one `urlopen` call.
- `test_call_chat_sends_user_agent_header()` — inspect the captured `urllib.request.Request` object's headers; assert `User-Agent` is present and non-empty (regression test for the 23 Nov 2026 Groq-403 incident — this header must never be removed).
- `test_call_chat_retries_on_http_5xx_then_succeeds()` — fixture sequence `[HTTPError(500), happy_path]`, monkeypatch `time.sleep` to a no-op, assert 2 calls and the final content is returned.
- `test_call_chat_gives_up_after_max_retries_on_persistent_5xx()` — all attempts 500, `max_retries=3`, assert exactly 3 calls then `GroqError` raised, message contains `"500"`.
- `test_call_chat_raises_groq_error_on_non_json_when_json_required()` — fixture `non_json_response.json`, `response_format_json=True`, assert `GroqError` raised and its message contains a truncated snippet of the bad content (assert substring, not full match — don't over-pin the truncation length).
- `test_call_chat_does_not_retry_on_4xx_auth_error()` — fixture `HTTPError(401)`, assert exactly 1 call (retrying on a bad API key wastes time and never succeeds) and `GroqError` message contains `"401"`.

### Suite 2: `task_ideator.py` (unit, offline, fixtures only)

**File:** `pipeline/tests_pipeline/test_task_ideator.py`

- `test_propose_task_returns_parsed_spec_dict()` — fixture happy path, assert all required keys present (`feature_id, title, varies_axis, requirements, acceptance_criteria, feature_test_ideas, regression_risk_notes`) with correct types (`requirements` is a non-empty list of strings, etc.).
- `test_propose_task_includes_used_axes_in_prompt()` — capture the `messages` argument passed to `groq_client.call_chat` (monkeypatch it directly, not `urlopen`), assert the user-content string contains every string from `used_axes`.
- `test_propose_task_propagates_groq_error()` — monkeypatch `groq_client.call_chat` to raise `GroqError`, assert `propose_task` does not swallow it (no bare `except Exception: pass` anywhere in this path).

### Suite 3: `reference_solver.py` (unit with fakes, offline)

**File:** `pipeline/tests_pipeline/test_reference_solver.py`

(These are the build prompt's own Task 2 tests — restated here as the authoritative spec so the test-writer and the builder can't drift apart. If the build prompt's tests already exist, extend rather than duplicate.)

- `test_build_solver_prompt_includes_previous_failure_on_retry()`.
- `test_generate_reference_stops_after_first_success()` — fake LLM + fake `validator.validate_task` both return success on attempt 1; assert `attempts_used == 1`.
- `test_generate_reference_gives_up_after_max_attempts()` — fake validator always fails; assert `attempts_used == max_attempts`, `verified is False`, `last_failure_output` non-empty.
- `test_generate_reference_feeds_prior_failure_into_next_prompt()` — fake validator fails attempt 1 with a specific string (`"AttributeError: no low_stock"`), succeeds attempt 2; capture the prompt built for attempt 2 and assert it contains that exact string. This is the one test that actually proves the "self-healing" claim is wired end to end, not just that retries happen.
- `@pytest.mark.live test_generate_reference_live_groq_and_docker()` — real Groq + real Docker, run manually before submission, not part of CI/default run. Record its terminal output into `pipeline/tests_pipeline/live_run_evidence.txt` and commit that file as part of the validation evidence.

### Suite 4: `batch.py` (unit with fakes, offline)

**File:** `pipeline/tests_pipeline/test_batch.py`

- `test_run_batch_retries_ideation_on_duplicate_axis()`.
- `test_run_batch_raises_variation_exhausted_after_max_retries()`.
- `test_run_batch_axis_comparison_is_case_and_whitespace_insensitive()` — axes `"Filter by Quantity"` and `"filter by quantity"` (extra trailing space) must count as a duplicate.
- `test_run_batch_marks_outcome_verified_false_when_solver_gives_up()` — fake `reference_solver.generate_reference` returns `verified=False`; assert the resulting `TaskOutcome.verified is False` and the task is still scaffolded (not dropped silently).
- `test_run_batch_result_task_count_matches_config()` — `task_count=3` with 3 always-distinct fake axes produces exactly 3 `TaskOutcome`s.

### Suite 5: `cli.py` (unit with mocks, offline)

**File:** `pipeline/tests_pipeline/test_cli.py`

- `test_cli_generate_requires_config_or_repo_flag()`.
- `test_cli_generate_accepts_repo_and_count_flags()`.
- `test_cli_generate_writes_tasks_jsonl_with_one_line_per_task()` — stub `batch.run_batch` to return a 2-item `BatchResult`, assert the written file has exactly 2 JSON lines, each `json.loads`-able into the right keys.
- `test_cli_generate_prints_summary_table_with_feature_id_and_verified_status()` — capture stdout, assert each task's `feature_id` and `verified` value (`True`/`False`, or `UNVERIFIED` per the build prompt's exact wording — align on whichever the implementer chose and pin it here) appear.
- `test_cli_exits_nonzero_and_names_docker_when_docker_unavailable()` — monkeypatch the docker-availability check to return `False`, assert exit code != 0 and the stderr/stdout message contains the word "Docker" (not a raw traceback).
- `test_cli_generate_is_idempotent_on_rerun_into_same_out_dir()` — run `run_batch`-stubbed CLI twice into the same `tmp_path` out dir with the same fake task outcomes, assert the second run doesn't crash and `tasks.jsonl` ends up with the expected (not doubled) line count.

### Suite 6: `adapters/` (unit, offline)

**File:** `pipeline/tests_pipeline/test_adapters.py`

- `test_registry_resolves_shelfkeeper_demo()`.
- `test_unknown_adapter_name_raises_clear_error()` — message names the unknown adapter string and lists valid options.
- `test_shelfkeeper_adapter_summarize_matches_repo_analyzer_output()` — call `ShelfKeeperAdapter().summarize("sample_repo")` and `repo_analyzer.analyze_repo("sample_repo")` directly, assert identical `RepoSummary` (regression guard against the adapter silently drifting from the function it wraps).

### Suite 7: Docker-backed integration tests (marked `@pytest.mark.docker`)

**File:** `pipeline/tests_pipeline/test_validator_integration.py`

- `test_validator_oracle_trial_passes_on_all_three_shipped_tasks()` — real `docker build` + real trial run against the 3 existing task dirs in `tasks/` (`low-stock-filter`, `search-items-by-name`, `rename-item-cli`); assert `task_is_solvable is True` for all three. This is the regression guard for "the build-prompt work didn't break the original hackathon submission."
- `test_validator_baseline_trial_fails_feature_but_passes_regression_on_all_three()` — same three tasks, assert `feature_test_discriminates is True` and `regression_isolated is True` for all three.
- `test_docker_cp_overlay_does_not_nest_directories()` — regression test for the 23 Nov 2026 `docker cp` nesting bug: build a trivial image with an existing `/app/pkg/` dir containing one file, overlay a reference dir with a same-named file plus a new file, assert both end up directly under `/app/pkg/` (not `/app/pkg/pkg/`).

### Suite 8: Full pipeline smoke test (marked `@pytest.mark.live`)

**File:** `pipeline/tests_pipeline/test_full_pipeline_live.py`

- `test_generate_three_tasks_end_to_end_against_sample_repo()` — run `cli.main(["generate", "--repo", "sample_repo", "--count", "3", "--out", "<tmp>"])` for real: real Groq calls, real Docker builds, real validator trials. Assert: 3 tasks produced, 3 distinct `varies_axis` values, `tasks.jsonl` has 3 lines, and re-running `validator.validate_task` on each produced task directory independently confirms the same verdicts the batch run reported (no drift between what the CLI claims and what re-validation finds).
- Record the full terminal output to `pipeline/tests_pipeline/live_run_evidence.txt` (same file Suite 3's live test appends to) — this file is the actual "validation evidence" artifact for the hackathon submission checklist; it must be regenerated, not edited by hand.

## Definition of done for this test prompt

- `pytest pipeline/ -m "not live and not docker" -v` — all green, runs in well under a minute, zero network/Docker calls.
- `pytest pipeline/ -m docker -v` — all green with Docker running.
- `pytest pipeline/ -m live -v` run manually at least once before submission, its output captured in `pipeline/tests_pipeline/live_run_evidence.txt` and committed.
- Coverage check (informal, not a hard gate): every public function listed in the build prompt's "Interfaces: Produces" lines has at least one direct test naming it.
