# Coding Task Factory — Innodata AI Hackathon (Track 1)

**Coding Task Factory** is an automated benchmark-generation pipeline and inspection workbench built for the **Innodata AI Hackathon Track 1**. Given a pinned open-source repository checkout, it ideates novel, non-overlapping feature tasks, synthesizes a self-healed reference patch (`solution/solution.patch`) and discriminative feature tests, packages each task in the exact **Harbor 0.25** (`schema_version = "1.4"`) layout, discovers real `pass_to_pass` and `fail_to_pass` suites inside Docker, and verifies every task with `nop`, `oracle`, and `harbor lint` checks.

- **Target Repository**: `https://github.com/pallets/click` (`BSD-3-Clause`)
- **Pinned Base Commit (40-char SHA)**: `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`
- **Task Contract**: Harbor `0.25.*` (`schema_version = "1.4"`, exact 10-file directory layout, partial float reward)
- **Offline Test Fixture**: `shelfkeeper_demo` (`sample_repo/`) is retained strictly for offline unit tests and is never used as a submission target.

---

## Requirements

Before running live generation or Harbor validation, verify the following prerequisites:

1. **Docker** running locally (`docker info` succeeds and can pull `python:3.12-slim`)
2. **Python 3.11+** (`tomllib` stdlib support; zero third-party runtime dependencies for the core pipeline)
3. **git** available on `PATH`
4. **Harbor `0.25.*`** installed (`pip install "harbor==0.25.*"`)
5. **Model API key** exported in an environment variable. Gemini is the default when its key is set:
   ```bash
   export GEMINI_API_KEY="your-gemini-api-key"   # from https://aistudio.google.com/apikey
   ```
   - Default model: `gemini-3.8-flash` through Gemini's OpenAI-compatible API. Override with `--model` or `LLM_MODEL`.
   - Groq also works: `export GROQ_API_KEY=...` and pass `--provider groq` (default model `openai/gpt-oss-120b`).
   - The CLI prints the model and provider it uses before starting. Rate-limit responses (HTTP 429) are waited out and retried automatically.
   - Busy-provider responses (HTTP 502/503/504) are retried with increasing waits. Each model call waits up to 300 seconds; change it with `LLM_TIMEOUT_SEC`. If replies are slow, `export LLM_REASONING_EFFORT=low` asks the model to think less.

---

## Generate and validate (real run)

```bash
export GEMINI_API_KEY="..."                      # model key
python pipeline/cli.py generate --adapter click --repo ./click --count 5 --out tasks
bash scripts/validate_with_harbor.sh tasks evidence   # Harbor nop + oracle on every task
python scripts/mutation_test.py --repo ./click --tasks tasks --evidence evidence   # how many injected faults the tests catch
```

`validate_with_harbor.sh` writes `evidence/<task>/harbor_nop.log`, `harbor_oracle.log` and their
`result.json` files, plus `evidence/rewards.md` / `rewards.json`. A task passes when nop scores 0.0 and
oracle scores 1.0. `mutation_test.py` writes `evidence/<task>/mutation_report.json` and
`evidence/mutation_summary.md`.

---

## Quick Start (One-Command Run)

### 1. Clone `pallets/click` at the exact pinned commit

`ClickAdapter.summarize()` checks `git -C <repo_root> rev-parse HEAD` and refuses to proceed if the checkout does not match the full 40-character base commit:

```bash
git clone https://github.com/pallets/click.git ./click
git -C ./click checkout cf19179e8e2fd54c601378cec9e0d21bb12b6fb1
```

### 2. Generate and validate 5 Harbor 0.25 tasks

```bash
python pipeline/cli.py generate --adapter click --repo ./click --count 5 --out tasks
```

This single command:
1. Summarizes `src/click` via AST and enumerates upstream tests + covered Click areas.
2. Ideates 5 distinct feature tasks with novelty filtering and case/whitespace-insensitive `variation_axis` deduplication.
3. Synthesizes `solution/solution.patch` and `tests/test_feature_<feature_id>.py` with self-healing retries in throwaway Docker containers.
4. Builds each task's Docker image (`pytest==9.2.0` pinned), runs the untouched Click test suite (`pytest -q -p no:cacheprovider --junitxml=/tmp/base.xml /app/tests`) to populate real `tests/pass_to_pass.json` and `tests/fail_to_pass.json`.
5. Executes dual-trial baseline (`nop`) and `oracle` verification, runs `harbor lint` (recording output in `evidence/<feature_id>/lint.txt`), and writes `tasks/tasks.jsonl` plus a console summary table.

---

## Re-Running Validation with Harbor (`harbor lint` & `harbor run`)

Each generated folder under `tasks/<feature_id>/` is a standalone Harbor `0.25.*` task package:

```text
tasks/<feature_id>/
├── instruction.md
├── task.toml
├── environment/
│   └── Dockerfile
├── solution/
│   ├── solve.sh
│   └── solution.patch
└── tests/
    ├── test.sh
    ├── test_feature_<feature_id>.py
    ├── fail_to_pass.json
    ├── pass_to_pass.json
    └── compute_reward.py
```

### Lint a task bundle

```bash
harbor lint tasks/<feature_id>
```

The only expected advisory is `shared-verifier` (required because `[verifier] environment_mode = "shared"` lets the verifier inspect agent edits in `/app`; see [docs/TECHNICAL.md](docs/TECHNICAL.md)).

### Run the `nop` baseline (must score `0.0`)

```bash
harbor run --path tasks/<feature_id> --agent nop
```

Verifies that on the untouched `pallets/click` checkout, all `pass_to_pass.json` tests pass and all `fail_to_pass.json` feature tests fail, producing `/logs/verifier/reward.txt` = `0.0`.

### Run the `oracle` reference solution (must score `1.0`)

```bash
harbor run --path tasks/<feature_id> --agent oracle
```

Applies `solution/solution.patch` via `solution/solve.sh` (`cd /app && git apply /solution/solution.patch`), executes `tests/test.sh`, and verifies `/logs/verifier/reward.txt` = `1.0`.

### Run an entire task batch directory

```bash
harbor run --path tasks --agent nop
harbor run --path tasks --agent oracle
```

---

## Offline Test Suite & Workbench Dashboard

### Run the pipeline unit & contract tests (no Docker or API key required)

```bash
npm test                                   # same as: python3 -m pytest -q pipeline/tests_pipeline -m "not live and not docker"
ruff check pipeline scripts                # lint (config in pyproject.toml)
python3 pipeline/tests_pipeline/run_suite.py "not live and not docker"   # zero-dependency runner used by the dashboard
```

100 offline tests cover every pipeline stage, the LLM client (with recorded replies), edit safety, the validator's
verdict rules and the mutation script. Docker and live suites are marked and skipped unless Docker or a key is
available. GitHub Actions (`.github/workflows/ci.yml`) runs the tests, lint, dashboard type check and build on
every push.

### Launch the Inspection Dashboard

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The dashboard reads real generated JSON and Harbor files directly from `tasks/tasks.jsonl`, `tasks/<feature_id>/validation_report.json`, and `evidence/*`. If no real run exists on disk yet, it shows an empty state with the CLI command above and an explicit **Load DEMO DATA** preview option (clearly stamped `DEMO DATA`).

Dashboard views:
- **Batch Generator**: Exportable SVG Pipeline Flow diagram, TOML/flag config builder, and real disk batch loader.
- **Variation Map**: 5-task × `pallets/click` subsystem coverage matrix demonstrating non-overlapping variation axes.
- **Harbor Inspector**: Per-task `nop` reward, `oracle` reward, feature test count, regression test count, mutation score, Click area touched, and full 10-file Harbor viewer.
- **Hardening Suite**: Real `evidence/*` explorer and live Python E2E test runner.

---

## Documentation & Evidence

- [agent.md](agent.md) — Guide for AI agents and reviewers: five-minute verification, pipeline map, task contract, rules for changes, and where each judging criterion is evidenced.
- [SECURITY.md](SECURITY.md) — Secret handling, untrusted model output, and dashboard server hardening.
- [failure_cases/](failure_cases/) — Every rejected task with its Harbor logs, a diagnosis, and the pipeline fix it led to.
- [docs/TECHNICAL.md](docs/TECHNICAL.md) — Architecture, design decisions, `[verifier] environment_mode = "shared"`, model choices, variation strategy, and `RepoAdapter` extension guide for `colinhacks/zod` and `open-source-parsers/jsoncpp`.
- [evidence/README.md](evidence/README.md) — Guide to the `evidence/` folder (Harbor lint & run logs, rewards table, mutation testing reports, failure cases, and manual fixes).
