# agent.md: guide for AI agents and reviewers

Coding Task Factory is the Track 1 entry of team **The Ground Truth** (team leader: Nagarajan R) in the
Innodata AI Hackathon 2026. It is an automated pipeline that reads a local clone of **pallets/click** at a pinned
commit and produces **Harbor 0.25** feature-development tasks. A task is written as verified only after it has passed
the validation matrix in Docker.

Use this file to find your way around the repository, run the checks, and change code without breaking the
contracts the judges rely on. Every claim here points to a file you can open or a command you can run.

| | |
|---|---|
| Target repository | `pallets/click` 8.5.1 at `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1` |
| Task format | Harbor 0.25, `task.toml` `schema_version = "1.4"`, shared verifier |
| Pipeline language | Python 3.11+ standard library only; pytest is used for testing |
| Model | `gemini-3.8-flash` (default); `openai/gpt-oss-120b` on Groq (supported alternative) |
| Dashboard | React 19 + Vite + Tailwind v4 + Express (`server.ts`), live at https://coding-task-factory.ai.studio |
| Licence | MIT (`LICENSE`) |

## Verify it in five minutes

```bash
# 1. Offline pipeline tests, no Docker and no API key (expect: 100 passed, 5 deselected)
python -m pytest -q pipeline/tests_pipeline -m "not live and not docker"

# 2. Lint (expect: All checks passed!)
ruff check pipeline scripts

# 3. Dashboard type check and production build
npm ci && npm run lint && npm run build

# 4. Harbor on the shipped tasks (needs Docker and harbor==0.25.*; expect nop 0.0 and oracle 1.0 for every task)
bash scripts/validate_with_harbor.sh tasks evidence

# 5. Mutation testing on the shipped tasks (needs a click checkout and pytest)
python scripts/mutation_test.py --repo ./click --tasks tasks --evidence evidence
```

GitHub Actions (`.github/workflows/ci.yml`) runs steps 1–3 on every push. It also checks that every package in
`tasks/` has a 40-character `base_commit`, all required files and non-empty `fail_to_pass.json` and
`pass_to_pass.json`.

## Generate tasks

```bash
git clone https://github.com/pallets/click ./click
git -C ./click checkout cf19179e8e2fd54c601378cec9e0d21bb12b6fb1
export GEMINI_API_KEY=...            # or GROQ_API_KEY with --provider groq
python pipeline/cli.py generate --adapter click --repo ./click --count 5 --out tasks
python pipeline/cli.py generate --adapter click --repo ./click --count 2 --out tasks --append   # add to an existing set
```

The CLI prints the model and provider, one progress line per step, and a summary table. It also writes
`tasks/tasks.jsonl`, which records each task's model, status and attempt count. If the model quota runs out it
saves the finished tasks and exits 1; rerun with `--append` to continue.

## How the pipeline works

| Step | File | What it guarantees |
|---|---|---|
| Analyze | `pipeline/adapters/click_adapter.py`, `pipeline/repo_analyzer.py` | Refuses to run unless the clone is at the pinned commit; AST map of `src/click` and its tests; 16 features click already has are excluded |
| Ideate | `pipeline/task_ideator.py` | One small new feature (about 20–80 lines, one or two files) with requirements, acceptance criteria and public API |
| Variation guard | `pipeline/batch.py` | Each task claims a normalised variation axis; a repeat is rejected and ideation retries |
| Reference solver | `pipeline/reference_solver.py`, `pipeline/code_context.py` | Shows the model only the code the feature touches, takes search-and-replace edits plus a feature test file, and retries up to 3 times with the real failure output |
| Package | `pipeline/scaffolder.py` | Writes the Harbor package; the patch is produced by `git diff` against `base_commit` |
| Docker validation | `pipeline/validator.py` | Builds the task image; `pass_to_pass` comes from running click's real suite (2,410 tests); runs baseline and oracle trials; `fail_to_pass` comes from those runs |
| Gate | `pipeline/validator.py` (`compute_verdict`) | Verified only if oracle = 1.0, baseline = 0.0, every `pass_to_pass` test passes at baseline, and every feature test passes with the reference |
| Lint | `pipeline/validator.py` (`run_harbor_lint`) | `harbor lint` may report only the expected `shared-verifier` notice |
| Mutation testing | `scripts/mutation_test.py` | Plants bugs in the reference patch and counts how many the graded tests catch |

The gate's last check exists because of a real finding. Mutation testing showed 3 tasks that passed Harbor with
oracle 1.0 while their reference failed some of their own feature tests. Those tests had silently dropped out of
`fail_to_pass.json`. See `failure_cases/run5_reference_fails_own_tests/README.md`.

## Repository map

```text
pipeline/               Task factory (Python standard library)
  cli.py                `generate` command, summary table, tasks.jsonl
  batch.py              Orchestrator: ideation, variation guard, solver, packaging, gate
  groq_client.py        LLM client for Gemini and Groq: rate-limit waits, 5xx back-off, https-only base URL
  code_context.py       Code context selection and safe application of model edits
  reference_solver.py   Self-healing reference and test generation
  scaffolder.py         Harbor package writer
  validator.py          Docker trials, reward computation, verdict, harbor lint
  adapters/             RepoAdapter protocol; click adapter; shelfkeeper_demo (offline test fixture only)
  tests_pipeline/       Offline unit tests, recorded model replies, Docker and live suites (marked)
scripts/
  validate_with_harbor.sh   harbor run nop + oracle on every task, writes evidence/
  mutation_test.py          Mutation testing, writes evidence/<task>/mutation_report.json
tasks/                  Shipped task packages (verified only) and tasks.jsonl
evidence/               Harbor logs and result.json files, rewards.md, mutation reports and summary
failure_cases/          Every rejected task, with Harbor logs, a diagnosis and the fix it led to
docs/TECHNICAL.md       Design decisions, assumptions, models, variation strategy
server.ts, src/         Inspection dashboard (reads tasks/ and evidence/ from disk; never invents results)
sample_repo/            Small package used by the offline tests
```

## Task package contract (do not break)

```text
tasks/<feature_id>/
  instruction.md            only file the coding agent sees
  task.toml                 schema_version "1.4", repository, 40-character base_commit, licence, [verifier] environment_mode = "shared"
  environment/Dockerfile    python:3.12-slim, git checkout <base_commit>, pip install -e . pytest==9.2.0
  solution/solve.sh         cd /app && git apply /solution/solution.patch
  solution/solution.patch   reference implementation
  tests/test.sh             copies the feature test in, runs pytest with JUnit XML, then compute_reward.py
  tests/test_feature_<id>.py
  tests/fail_to_pass.json   from real runs, never from parsing
  tests/pass_to_pass.json   from real runs, never from parsing
  tests/compute_reward.py   0.0 if any pass_to_pass test fails, else passed fail_to_pass / total; skipped and xfailed are neutral
```

## Rules for agents changing this repository

- Keep `pipeline/` on the standard library. Add third-party packages only to tests or tooling.
- Never derive `fail_to_pass` or `pass_to_pass` from parsing test files. They must come from container runs.
- Never mark a task verified outside `compute_verdict`, and never edit generated tasks, patches or tests by hand.
  If a task is wrong, fix the pipeline and regenerate, and file the rejected task in `failure_cases/` with a README.
- Treat model output as untrusted. Edits may only touch existing package files, new files must be relative paths
  inside the repository (`code_context.is_safe_relative_path`), and subprocesses always take argument lists.
- Read keys only from environment variables, and never write keys, tokens or `.env` files to the repository.
- Add or update a test in `pipeline/tests_pipeline/` with every behaviour change. Recorded model replies live in
  `tests_pipeline/fixtures/`. Mark tests that need Docker with `@pytest.mark.docker`, and tests that need a key with
  `@pytest.mark.live`.
- The dashboard must show only what is on disk. Sample data is labelled as sample data.

## Judging criteria: where to look

| Criterion | Evidence |
|---|---|
| Implementation and repeatability | One-command CLI; pinned commit and pytest version; `--append` resume; CI; `README.md` setup |
| Validity and validation evidence | `evidence/rewards.md`, `evidence/<task>/harbor_*.log` and `*_result.json`, `tasks/evidence/<task>/lint.txt`, `evidence/mutation_summary.md` |
| Test-suite integrity | Gate in `validator.compute_verdict`; `reference_failing_feature_tests` check; mutation reports |
| Task quality and novelty | `tasks/<id>/instruction.md`; exclusion list of existing click features; variation axes in `tasks.jsonl` |
| Failure cases and manual fixes | `failure_cases/*/README.md`; no generated output was edited by hand |
| Code quality | Ruff-clean, type-hinted Python; tests for every pipeline stage; `tsc --noEmit` clean dashboard |
| Security | `SECURITY.md`: env-only secrets, https-only model endpoint, path checks on model output and server reads |
| Efficiency | Compact prompts (about 2–5k tokens); `pass_to_pass` discovered once per Docker image and cached; Harbor runs take about 10 s per task once the image is cached |
| Accessibility (dashboard) | Skip link, focus moved to the page on navigation, polite live region for batch status, labelled navigation and controls, visible focus, reduced-motion support |

## Known limits

- Only `pallets/click` has an adapter. zod and jsoncpp would each need one adapter class plus a Dockerfile and
  test command (`docs/TECHNICAL.md`, section 7).
- Generation is bounded by the free Gemini daily quota. The CLI stops cleanly and resumes with `--append`.
- The Groq model is supported, but on the same prompts it verified 0 of 4 tasks
  (`failure_cases/run4_groq_and_gemini_unverified/`).
