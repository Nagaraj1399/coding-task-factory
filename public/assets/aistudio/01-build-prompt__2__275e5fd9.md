# 01 — Build Prompt: Coding Task Factory, Product Hardening

> Feed this to an agentic coding IDE (Claude Code, Antigravity, Cursor agent, etc.) pointed at `D:\Hermes\innodata\pipeline\`. The MVP in that folder already works end-to-end (verified 23 Nov 2026: Docker build + 2 live trials per task, 3/3 tasks validated). This prompt turns it into a real product: a CLI tool, self-healing generation, and a config-driven adapter so it can point at Innodata's real repo the moment that's released.

**Do not restructure anything that already works.** `repo_analyzer.py`, `task_ideator.py`, `scaffolder.py`, `validator.py` and the Harbor-format task layout they emit (`instruction.md` / `task.toml` / `environment/` / `solution/` / `tests/test.sh` → `/logs/verifier/reward.txt`) are the contract. Extend them; don't rewrite them.

## Current state (ground truth, read before coding)

- `sample_repo/` — demo target repo (Python inventory CLI, pytest suite, git history).
- `repo_analyzer.py::analyze_repo(repo_root, package_dir, test_dir) -> RepoSummary` — AST summary + git commit sha + existing test names as "used axes".
- `task_ideator.py::propose_task(summary: RepoSummary, used_axes: list[str]) -> dict` — one live Groq call (`openai/gpt-oss-120b`, raw `urllib`, requires a `User-Agent` header or Groq 403s), returns a JSON spec: `feature_id, title, varies_axis, requirements[], acceptance_criteria[], feature_test_ideas[], regression_risk_notes`.
- `scaffolder.py::scaffold_task(spec, commit_sha, base_repo_dir, out_dir, reference_files: dict[str,str], feature_test_code: str, human_corrections: list[str]|None) -> Path` — writes one Harbor task dir.
- `validator.py::validate_task(task_dir: Path) -> dict` — builds the task's Docker image, runs an Oracle trial (reference applied) and a Baseline trial (untouched commit), writes `validation_report.json`. **Known gotcha already fixed here:** `docker cp <dir> container:/existing-dir` nests instead of replacing — `run_trial()` copies files individually; keep that pattern anywhere else you copy a tree into an already-populated container path.
- `build_tasks.py` — today, hand-authors `reference_files` and `feature_test_code` per task (human-reviewed, not auto-synthesized). This is the main gap: Task 2 below replaces this with a self-healing auto-generation loop.

## Global constraints

- Python 3.11+, stdlib + `pytest` only for the pipeline itself (no new heavy deps without a reason — Groq calls stay on raw `urllib`, keep it that way).
- Docker must stay the only hard runtime dependency; never assume a cloud sandbox (Daytona/Modal/E2B) is available, but leave one seam for it (see Task 5).
- `GROQ_API_KEY` is the only required env var. Never hardcode a key anywhere, ever — grep the diff for `gsk_` before calling a task done.
- Every new module gets its own test file under `tests_pipeline/` (new dir, so it's never confused with the demo repo's own `sample_repo/tests/`).
- Preserve the Harbor task-directory contract exactly: `instruction.md`, `task.toml`, `environment/Dockerfile`, `solution/solve.sh` + `solution/reference/`, `tests/test.sh`, `tests/feature_test.py`. Downstream validator/Docker logic depends on these exact names.

## Review Focus (what a reviewer will specifically check)

1. A malformed/non-JSON Groq response must not crash the pipeline silently — it must retry then raise a clear, typed error.
2. Two generated tasks in the same batch must never share a `varies_axis` (case-insensitively) or the batch must reject/retry — this is the entire point of the "Meaningful Variation" rubric line.
3. An auto-generated reference implementation that fails its own Oracle trial must not be silently packaged as if it passed — the CLI's summary table must flag it as `UNVERIFIED`, never `PASS`.
4. Re-running the CLI on the same repo + same `--out` dir must not silently corrupt or partially overwrite a previous run — old task dirs are either reused (idempotent) or explicitly replaced, never left in a mixed state.
5. Docker unavailability (not installed, daemon down) must degrade to a clear actionable error from the CLI, not a raw `FileNotFoundError` stack trace or a silent skip that reports success.

---

### Task 1: Typed config + CLI entrypoint

**Files:**
- Create: `pipeline/ictf_config.py`
- Create: `pipeline/cli.py`
- Test: `pipeline/tests_pipeline/test_ictf_config.py`
- Test: `pipeline/tests_pipeline/test_cli.py`

**Interfaces:**
- Produces: `ictf_config.PipelineConfig` dataclass — fields `repo_root: str`, `package_dir: str = "shelfkeeper"`, `test_dir: str = "tests"`, `task_count: int = 3`, `model: str = "openai/gpt-oss-120b"`, `out_dir: str = "tasks"`, `max_ideation_retries: int = 3`.
- Produces: `ictf_config.load_config(path: str) -> PipelineConfig` — reads TOML, raises `ictf_config.ConfigError` (new exception class) with a human-readable message on a missing/invalid field, never a bare `KeyError`.
- Consumes (Task 1 only wires these, doesn't change them): `repo_analyzer.analyze_repo`, `task_ideator.propose_task`.

- [ ] **Step 1: Write failing config tests** — `test_ictf_config.py`: `test_load_config_reads_all_fields(tmp_path)` (write a TOML, assert every field), `test_load_config_missing_repo_root_raises_config_error(tmp_path)` (TOML with no `repo_root` key raises `ConfigError`, not `KeyError`).
- [ ] **Step 2: Run, verify failure** — `pytest pipeline/tests_pipeline/test_ictf_config.py -v` → FAIL, module not found.
- [ ] **Step 3: Implement `ictf_config.py`** — `PipelineConfig` as `@dataclass`, `load_config` using `tomllib` (stdlib in 3.11+), validate `repo_root` is present and is a directory that exists, else raise `ConfigError(f"repo_root not found: {value}")`.
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Write failing CLI tests** — `test_cli.py`: `test_cli_generate_requires_config_or_repo_flag(capsys)` (no args → non-zero exit, usage message on stderr), `test_cli_generate_accepts_repo_and_count_flags(tmp_path, monkeypatch)` (monkeypatch `cli.run_pipeline` to a stub, assert it's called with a `PipelineConfig` built from `--repo <path> --count 2`).
- [ ] **Step 6: Run, verify failure.**
- [ ] **Step 7: Implement `cli.py`** — `argparse` with subcommand `generate` (`--config PATH` or `--repo PATH --count N --out DIR --model NAME`), one positional-free entrypoint `main(argv=None) -> int`, dispatches to `run_pipeline(config: PipelineConfig) -> BatchResult` (stub for now, real body is Task 2). `if __name__ == "__main__": raise SystemExit(main())`.
- [ ] **Step 8: Run, verify pass.**
- [ ] **Step 9: Commit** — `git add pipeline/ictf_config.py pipeline/cli.py pipeline/tests_pipeline/ && git commit -m "feat: typed config + CLI entrypoint"`.

### Task 2: Self-healing reference-implementation generation

This is the core product gap: today a human writes `reference_files` by hand per task. A real "Coding Task Factory" generates the reference implementation too, and only asks a human when it can't make one pass on its own.

**Files:**
- Create: `pipeline/reference_solver.py`
- Modify: `pipeline/validator.py` — no signature changes, reused as-is by the new retry loop.
- Test: `pipeline/tests_pipeline/test_reference_solver.py`

**Interfaces:**
- Consumes: `task_ideator.propose_task` output shape (the spec dict), `scaffolder.scaffold_task`, `validator.validate_task`.
- Produces: `reference_solver.generate_reference(spec: dict, repo_summary, max_attempts: int = 3) -> ReferenceAttempt` where `ReferenceAttempt` is a dataclass: `files: dict[str,str]` (same shape as `scaffolder`'s `reference_files` arg), `feature_test_code: str`, `attempts_used: int`, `verified: bool`, `last_failure_output: str | None`.
- Behavior: on each attempt, prompt the LLM (same Groq client as `task_ideator`, new system prompt) with the spec + the target files' CURRENT full contents (from `repo_summary`) + (on retry) the previous attempt's pytest failure output, asking for full replacement file contents for every file it needs to touch, as strict JSON `{"files": {"path": "full new content"}, "feature_test_code": "..."}`. After each attempt, scaffold a THROWAWAY task dir under a temp directory, call `validator.validate_task` on it, and check `verdict.task_is_solvable`. Stop retrying once `verified=True` or `max_attempts` reached.

- [ ] **Step 1: Write failing test for the data class and the prompt-building helper** — `test_reference_solver.py::test_build_solver_prompt_includes_previous_failure_on_retry()`: call the (to-be-written) `reference_solver._build_prompt(spec, repo_summary, previous_failure_output="AttributeError: ...")` and assert the string contains both the spec's `feature_id` and the literal previous failure text.
- [ ] **Step 2: Run, verify failure.**
- [ ] **Step 3: Implement `_build_prompt`** in `reference_solver.py` — pure string function, no network call, easy to unit test without mocking Groq.
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Write failing test for the retry loop using a fake LLM + fake validator** — `test_generate_reference_stops_after_first_success(monkeypatch)`: monkeypatch `reference_solver._call_llm_for_reference` to return a canned good `ReferenceAttempt`-shaped dict on attempt 1, monkeypatch `validator.validate_task` to return `{"verdict": {"task_is_solvable": True, ...}}`, assert `generate_reference(...).attempts_used == 1` and `.verified is True`. Also write `test_generate_reference_gives_up_after_max_attempts(monkeypatch)`: fake validator always returns `task_is_solvable: False`, assert `attempts_used == max_attempts` and `.verified is False` and `.last_failure_output` is non-empty.
- [ ] **Step 6: Run, verify failure.**
- [ ] **Step 7: Implement `generate_reference`** — loop `max_attempts` times: call LLM, scaffold into a `tempfile.TemporaryDirectory()`, call `validator.validate_task`, break on success, else carry `oracle_trial.full_output` (or baseline, whichever is the failure signal) into the next attempt's prompt.
- [ ] **Step 8: Run, verify pass.**
- [ ] **Step 9: Wire into the real pipeline** — add a live (non-mocked, marked `@pytest.mark.live`) test `test_generate_reference_live_groq_and_docker()` that runs the full real loop against `sample_repo` for one fresh spec from `task_ideator.propose_task`, skipped unless `GROQ_API_KEY` is set and `docker info` succeeds. Run it once manually, confirm it actually passes end-to-end, paste the terminal output into the PR description — this is the task that proves the whole self-healing claim is real and not just unit-tested with fakes.
- [ ] **Step 10: Commit.**

### Task 3: Batch generation with enforced variation + summary table

**Files:**
- Modify: `pipeline/cli.py` — implement the real `run_pipeline`.
- Create: `pipeline/batch.py`
- Test: `pipeline/tests_pipeline/test_batch.py`

**Interfaces:**
- Produces: `batch.BatchResult` dataclass — `tasks: list[TaskOutcome]` where `TaskOutcome = {feature_id, varies_axis, verified, attempts_used, task_dir}`.
- Produces: `batch.run_batch(config: PipelineConfig) -> BatchResult` — loops `config.task_count` times: call `task_ideator.propose_task(summary, used_axes)`, if the returned `varies_axis` case-insensitively matches (exact string OR >0.8 token-overlap — pick exact+normalized-whitespace match, keep it simple and testable) any axis already in `used_axes`, retry ideation up to `config.max_ideation_retries` times before giving up and raising `batch.VariationExhaustedError`; otherwise append the axis, call `reference_solver.generate_reference`, call `scaffolder.scaffold_task`, append a `TaskOutcome`.
- `cli.py`'s `generate` subcommand calls `run_batch`, then prints a fixed-width summary table (feature_id | varies_axis | verified | attempts) to stdout, and writes `<out_dir>/tasks.jsonl` (one `TaskOutcome` per line, for downstream tooling/judges to parse without walking the directory tree).

- [ ] **Step 1: Write failing test for the duplicate-axis guard** — `test_batch.py::test_run_batch_retries_ideation_on_duplicate_axis(monkeypatch)`: monkeypatch `task_ideator.propose_task` to return axis `"foo"` twice then `"bar"`, assert `run_batch` with `task_count=2` ends up with `["foo", "bar"]`, not `["foo", "foo"]`.
- [ ] **Step 2: Run, verify failure.**
- [ ] **Step 3: Implement the guard + `run_batch`** (mock `reference_solver.generate_reference` and `scaffolder.scaffold_task` in this test via monkeypatch — this test is about the axis logic, not the full pipeline).
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Write failing test for `VariationExhaustedError`** — all ideation calls return the same axis, `max_ideation_retries=2`, assert the error is raised with a message naming the repeated axis.
- [ ] **Step 6: Run, verify failure → implement → pass.**
- [ ] **Step 7: Write failing test for `tasks.jsonl`** — `test_cli_generate_writes_tasks_jsonl(tmp_path, monkeypatch)`: stub `batch.run_batch`, run the CLI, assert the file exists and each line `json.loads`-es into the right shape.
- [ ] **Step 8: Run, verify failure → implement → pass.**
- [ ] **Step 9: Commit.**

### Task 4: Robust Groq client (retries, JSON-repair, typed errors)

**Files:**
- Modify: `pipeline/task_ideator.py` — extract `_call_groq` into a shared, reusable client.
- Create: `pipeline/groq_client.py`
- Test: `pipeline/tests_pipeline/test_groq_client.py`

**Interfaces:**
- Produces: `groq_client.GroqError(Exception)`, `groq_client.call_chat(messages: list[dict], model: str, response_format_json: bool = True, max_retries: int = 3) -> str` — on a non-2xx response or a response body that isn't valid JSON when `response_format_json=True`, retries with exponential backoff (e.g. `0.5 * 2**attempt` seconds, capped), and after exhausting retries raises `GroqError` with the last HTTP status/body snippet in the message. Always sets the `User-Agent` header (the 403 Hermes hit on 23 Nov 2026 without one).
- `task_ideator._call_groq` and (Task 2's) `reference_solver`'s LLM call both become thin wrappers over `groq_client.call_chat`.

- [ ] **Step 1: Write failing test using a fake `urllib.request.urlopen`** — `test_groq_client.py::test_call_chat_retries_on_5xx_then_succeeds(monkeypatch)`: monkeypatch to raise `HTTPError(500)` once then return a valid 200 JSON body, assert `call_chat` returns the content and was called twice (use a call counter, not real sleeps — monkeypatch `time.sleep` to a no-op).
- [ ] **Step 2: Run, verify failure.**
- [ ] **Step 3: Implement `groq_client.py`.**
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Write failing test for the JSON-repair path** — `test_call_chat_raises_groq_error_on_persistent_non_json(monkeypatch)`: every attempt returns `choices[0].message.content = "not json"`, assert `call_chat` (with `response_format_json=True`) raises `GroqError` after `max_retries` attempts, and the exception message contains the literal offending content (truncated) so a human can debug without re-running.
- [ ] **Step 6: Run, verify failure → implement → pass.**
- [ ] **Step 7: Refactor `task_ideator.py` to use `groq_client.call_chat`; re-run `pipeline/tests_pipeline/` and the existing manual smoke test (`python task_ideator.py sample_repo '[]'`) to confirm no behavior change.**
- [ ] **Step 8: Commit.**

### Task 5: Adapter seam for Innodata's real task-interface spec

**Files:**
- Create: `pipeline/adapters/__init__.py`
- Create: `pipeline/adapters/shelfkeeper_demo.py` (today's behavior, extracted)
- Create: `pipeline/adapters/base.py`
- Test: `pipeline/tests_pipeline/test_adapters.py`

**Interfaces:**
- Produces: `adapters.base.RepoAdapter` — a `Protocol` with one method, `summarize(repo_root: str) -> RepoSummary` (exact same `RepoSummary` shape `repo_analyzer` already defines — do not create a second summary type).
- `adapters.shelfkeeper_demo.ShelfKeeperAdapter` wraps today's `repo_analyzer.analyze_repo(repo_root, package_dir="shelfkeeper", test_dir="tests")` call unchanged.
- `PipelineConfig` (Task 1) gains an `adapter: str = "shelfkeeper_demo"` field; `batch.run_batch` looks it up via a small registry dict in `adapters/__init__.py` (`{"shelfkeeper_demo": ShelfKeeperAdapter}`) instead of calling `repo_analyzer.analyze_repo` directly.
- **Day-1 spike, do not guess:** once Innodata's real task-interface doc is available (post-registration), write `adapters/innodata_real.py` implementing the same `RepoAdapter` protocol against their actual repo layout and task-interface fields. Until then, leave a `# TODO(spike): implement once Innodata's task-interface spec is released — see STRATEGY.md` comment in `adapters/__init__.py`; do not fabricate field names for a spec you have not seen.

- [ ] **Step 1: Write failing test** — `test_adapters.py::test_registry_resolves_shelfkeeper_demo()`: `adapters.get_adapter("shelfkeeper_demo")` returns a `ShelfKeeperAdapter` instance; `test_unknown_adapter_name_raises_clear_error()`.
- [ ] **Step 2: Run, verify failure.**
- [ ] **Step 3: Implement `base.py`, `shelfkeeper_demo.py`, the registry in `__init__.py`.**
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Wire `batch.run_batch` to use the adapter registry; re-run the full existing test suite (`pytest pipeline/ -v`) to confirm zero regressions.**
- [ ] **Step 6: Commit.**

## Self-review before you call this done

- Re-run `python validator.py` against the 3 original hand-authored tasks in `tasks/` — they must still validate clean (`task_is_solvable: true`, `feature_test_discriminates: true`, `regression_isolated: true`). If any regress, you broke the contract; fix before moving on.
- Run `pipeline/cli.py generate --repo sample_repo --count 3 --out tasks_v2` end-to-end for real (not mocked) at least once; attach the printed summary table and `tasks_v2/tasks.jsonl` contents to your handoff.
- Grep the whole diff for `gsk_` — must be empty.
- Confirm every new module has a corresponding test file under `pipeline/tests_pipeline/` and `pytest pipeline/ -v` is green.
