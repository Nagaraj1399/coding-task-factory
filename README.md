<div align="center">

# Coding Task Factory

**Automated Harbor 0.25 Coding Benchmark Pipeline & Factory Floor Inspection Workbench**

*Innodata AI Hackathon 2026 — Track 1 · Team **The Ground Truth** (Lead: Nagarajan R)*

[![Live App](https://img.shields.io/badge/Live%20App-coding--task--factory.ai.studio-F4C21B?style=for-the-badge&labelColor=16233A)](https://coding-task-factory.ai.studio)

[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B%20stdlib-16233A?logo=python&logoColor=F4C21B)](https://www.python.org/)
[![Harbor 0.25](https://img.shields.io/badge/Harbor-0.25%20(schema%201.4)-1E7F4F)](#harbor-025-task-contract)
[![Target Repo](https://img.shields.io/badge/Target-pallets%2Fclick%20%40%20cf19179e-2C4A7A?logo=github)](https://github.com/pallets/click/commit/cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
[![Offline Tests](https://img.shields.io/badge/Offline%20Tests-100%20passing-1E7F4F)](#offline-test-suite--ci)
[![License: MIT](https://img.shields.io/badge/License-MIT-556070)](LICENSE)

<p>
  <strong>Live Workbench:</strong> <a href="https://coding-task-factory.ai.studio">https://coding-task-factory.ai.studio</a>
</p>

<p>
  <a href="#system-architecture">Architecture</a> ·
  <a href="#pipeline-flow">Pipeline Flow</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#harbor-025-task-contract">Harbor Contract</a> ·
  <a href="#validation--mutation-testing">Validation</a> ·
  <a href="#inspection-workbench">Workbench</a> ·
  <a href="#documentation--evidence">Documentation</a>
</p>

</div>

---

**Coding Task Factory** transforms a pinned open-source repository checkout into verified, self-contained **Harbor 0.25** coding benchmark tasks. Starting from a local `pallets/click` checkout at an exact 40-character commit SHA, the pipeline ideates novel, non-overlapping feature tasks, synthesizes a self-healed reference patch (`solution/solution.patch`) and discriminative feature tests, discovers real `pass_to_pass` and `fail_to_pass` suites inside Docker, and verifies every package with `nop`, `oracle`, `harbor lint`, and mutation testing.

| Specification | Detail |
| :--- | :--- |
| **Target Repository** | [`pallets/click`](https://github.com/pallets/click) 8.5.1 (`BSD-3-Clause`) |
| **Pinned Base Commit** | `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1` (enforced 40-char hex SHA) |
| **Task Format** | Harbor `0.25.*`, `task.toml` `schema_version = "1.4"`, 10-file layout, shared verifier |
| **Core Pipeline Runtime** | Python 3.11+ standard library only (zero third-party runtime dependencies) |
| **Supported LLM Providers** | Gemini `gemini-3.8-flash` (default via `GEMINI_API_KEY`) · Groq `openai/gpt-oss-120b` (`--provider groq`) |
| **Inspection Workbench** | React 19 + Vite + Tailwind CSS v4 + Express (`server.ts`) — [coding-task-factory.ai.studio](https://coding-task-factory.ai.studio) |
| **Offline Test Fixture** | `shelfkeeper_demo` (`sample_repo/`) — strictly for offline unit tests, never a submission target |

---

## System Architecture

The system separates repository discovery (`RepoAdapter`), deterministic task generation (`pipeline/`), container-isolated verification (`Docker` + `Harbor 0.25`), and read-only evidence inspection (`server.ts` + `src/`).

<p align="center">
  <img src="docs/diagrams/system-architecture.svg" alt="Coding Task Factory 4-layer system architecture diagram" width="100%" />
</p>

### Repository Layout

```text
coding-task-factory/
├── pipeline/                     # Core task factory (Python 3.11+ stdlib only)
│   ├── cli.py                    # CLI entry point (`generate`, `--append`, summary table, tasks.jsonl)
│   ├── batch.py                  # Batch orchestrator, canonical variation guard & quota-safe persistence
│   ├── task_ideator.py           # Compact AST-driven ideation & Track 1 novelty/scope filter
│   ├── code_context.py           # Targeted AST symbol extraction & safe relative-path edit engine
│   ├── reference_solver.py       # Self-healing reference patch + feature test synthesizer (<=3x retries)
│   ├── scaffolder.py             # Harbor 0.25 (schema 1.4) 10-file task package writer
│   ├── validator.py              # Docker JUnit P2P/F2P discovery, dual-trial verdict gate & harbor lint
│   ├── groq_client.py            # HTTPS-only LLM client (Gemini & Groq) with 429 waits & 5xx backoff
│   ├── ictf_config.py            # Typed config & 40-char base_commit enforcement
│   ├── adapters/                 # RepoAdapter protocol, ClickAdapter & offline shelfkeeper_demo fixture
│   └── tests_pipeline/           # 100 offline unit/contract tests + marked Docker & live suites
├── scripts/                      # Harbor batch runner (validate_with_harbor.sh) & mutation_test.py
├── tasks/                        # Verified Harbor task packages + tasks.jsonl manifest
├── evidence/                     # Harbor nop/oracle logs, result.json, rewards.md & mutation reports
├── failure_cases/                # Rejected runs, Harbor logs, root-cause diagnoses & pipeline fixes
├── docs/                         # Technical architecture (TECHNICAL.md) & exportable SVG diagrams
├── server.ts & src/              # Factory Floor Inspection Workbench (Express + React 19 + Tailwind v4)
├── agent.md                      # 5-minute verification guide & contracts for reviewers and AI agents
└── SECURITY.md                   # Secret handling, untrusted model output & server hardening
```

---

## Pipeline Flow

Every task passes through an 8-stage deterministic-gated pipeline. No task is marked verified unless it passes real container `pass_to_pass` / `fail_to_pass` discovery, scores `0.0` on `nop` and `1.0` on `oracle`, passes every feature test on the reference solution, and passes `harbor lint`.

<p align="center">
  <img src="docs/diagrams/pipeline-flow.svg" alt="Coding Task Factory 8-stage pipeline flow diagram" width="100%" />
</p>

<details>
<summary><strong>View interactive Mermaid flowchart</strong></summary>

```mermaid
flowchart LR
    Repo[("pallets/click<br/>pinned 40-char SHA")] --> S1["01. Ideator<br/>ClickAdapter AST + LLM"]
    S1 --> S2["02. Novelty Check<br/>16 covered areas + scope rules"]
    S2 --> S3["03. Variation Guard<br/>Canonical axis dedup"]
    S3 -. "duplicate / covered<br/>(retry)" .-> S1
    S3 --> S4["04. Reference Solver<br/>Targeted AST + safe edits"]
    S4 --> S5["05. Package Writer<br/>Harbor 0.25 10-file bundle"]
    S5 --> S6["06. Docker Validation<br/>Real JUnit P2P / F2P discovery"]
    S6 -. "oracle / test failure<br/>traceback retry (<=3x)" .-> S4
    S6 --> S7["07. Harbor Gate & Lint<br/>nop=0.0 · oracle=1.0 · lint"]
    S7 --> S8["08. Mutation Testing<br/>Fault injection audit"]
    S8 --> Out[("tasks/ + evidence/<br/>Verified Benchmark Artifacts")]

    style S4 fill:#DCE1EA,stroke:#16233A,color:#16233A
    style S7 fill:#DDF0E5,stroke:#1E7F4F,color:#0F4A2D
    style S8 fill:#DDF0E5,stroke:#1E7F4F,color:#0F4A2D
```

</details>

### Stage-by-Stage Guarantees

| Stage | Module | Guarantee |
| :--- | :--- | :--- |
| **01. Ideate** | `pipeline/adapters/click_adapter.py`, `task_ideator.py` | Verifies exact `git rev-parse HEAD == base_commit`; sends compact ~1.5k-token AST overview to propose a scoped feature spec. |
| **02. Novelty Check** | `pipeline/task_ideator.py` | Deterministically rejects bug fixes, security exploits, network dependencies, and 16 upstream Click areas (`CLICK_COVERED_FEATURE_AREAS`). |
| **03. Variation Guard** | `pipeline/batch.py` | Normalizes `varies_axis` (case/whitespace) and retries ideation on collision so each batch covers orthogonal subsystems. |
| **04. Reference Solver** | `pipeline/reference_solver.py`, `code_context.py` | Sends only referenced symbols (~2–4.5k tokens vs ~126k whole-repo), applies validated relative-path edits, and self-heals with pytest tracebacks (`<=3x`). |
| **05. Package Writer** | `pipeline/scaffolder.py` | Writes the exact 10-file Harbor `0.25` bundle with a clean `instruction.md` (zero leaked factory metadata) and `git diff` patch. |
| **06. Docker Validation** | `pipeline/validator.py` | Runs real `pytest --junitxml` inside `python:3.12-slim` (`pytest==9.2.0`) to populate `pass_to_pass.json`, `fail_to_pass.json`, and checks `reference_failing_feature_tests == 0`. |
| **07. Harbor Gate & Lint** | `pipeline/validator.py`, `scripts/validate_with_harbor.sh` | Marks verified **only** when `nop == 0.0`, `oracle == 1.0`, zero `pass_to_pass` regressions, all feature tests pass on reference, and `harbor lint` reports at most `shared-verifier`. |
| **08. Mutation Testing** | `scripts/mutation_test.py` | Injects targeted faults into added patch lines and measures how many mutants are caught by `fail_to_pass.json`, persisting `evidence/<id>/mutation_report.json`. |

---

## Quick Start

### Prerequisites

1. **Docker** running locally (`docker info` succeeds and can pull `python:3.12-slim`)
2. **Python 3.11+** (`tomllib` stdlib support; zero third-party runtime dependencies for `pipeline/`)
3. **Git** available on `PATH`
4. **Harbor `0.25.*`** installed (`pip install "harbor==0.25.*"`)
5. **Model API key** exported in your shell environment:
   ```bash
   export GEMINI_API_KEY="your-gemini-api-key"   # default provider (gemini-3.8-flash)
   # Alternative: export GROQ_API_KEY="..." and pass --provider groq (openai/gpt-oss-120b)
   ```
   > **Resilience controls**: Override the model with `--model` or `LLM_MODEL`. HTTP `429` rate limits are waited out automatically without burning retries; `502`/`503`/`504` responses back off exponentially. Adjust per-call timeout with `LLM_TIMEOUT_SEC` (default `300s`) or reduce reasoning latency with `export LLM_REASONING_EFFORT=low`.

### 1. Clone `pallets/click` at the exact pinned commit

`ClickAdapter.summarize()` validates `git -C <repo_root> rev-parse HEAD` and refuses to run if the checkout drifts:

```bash
git clone https://github.com/pallets/click.git ./click
git -C ./click checkout cf19179e8e2fd54c601378cec9e0d21bb12b6fb1
```

### 2. Generate and verify a batch of Harbor 0.25 tasks

```bash
# Generate 5 verified tasks into tasks/
python pipeline/cli.py generate --adapter click --repo ./click --count 5 --out tasks

# Resume or append additional tasks without overwriting existing ones
python pipeline/cli.py generate --adapter click --repo ./click --count 2 --out tasks --append
```

If provider quota runs out mid-batch, finished tasks are saved cleanly and the CLI exits `1` so you can resume with `--append`.

---

## Harbor 0.25 Task Contract

Every generated folder under `tasks/<feature_id>/` is a standalone, offline-verifiable **Harbor `0.25.*`** (`schema_version = "1.4"`) task package:

```text
tasks/<feature_id>/
├── instruction.md                 # Sole prompt visible to evaluated coding agents (no internal metadata)
├── task.toml                      # schema_version = "1.4", 40-char base_commit, shared verifier
├── environment/
│   └── Dockerfile                 # python:3.12-slim, git clone + checkout base_commit, pytest==9.2.0
├── solution/
│   ├── solve.sh                   # cd /app && git apply /solution/solution.patch
│   └── solution.patch             # Reference implementation generated via git diff
└── tests/
    ├── test.sh                    # Copies feature tests, runs pytest --junitxml, invokes compute_reward.py
    ├── test_feature_<id>.py       # Discriminative feature test suite
    ├── fail_to_pass.json          # Real container-discovered failing->passing JUnit node IDs
    ├── pass_to_pass.json          # Real container-discovered baseline passing JUnit node IDs
    └── compute_reward.py          # Stdlib-only partial float scorer (neutral skips & xfails)
```

### Partial Float Reward Semantics (`tests/compute_reward.py`)

- Returns **`0.0`** if **any** `pass_to_pass` test fails (regression gate).
- Otherwise writes **`f2p_passed / len(f2p)`** (`0.0` to `1.0`) to `/logs/verifier/reward.txt`.
- Treats pytest `<skipped>` and `@pytest.mark.xfail` nodes as **neutral** so upstream Click platform skips never penalize valid solutions.

---

## Validation & Mutation Testing

Run the full Harbor dual-trial suite and mutation testing against generated tasks:

```bash
# Run Harbor nop (expect 0.0) + oracle (expect 1.0) across all tasks -> writes evidence/rewards.{md,json}
bash scripts/validate_with_harbor.sh tasks evidence

# Inject targeted faults into each reference patch -> writes evidence/<task>/mutation_report.json
python scripts/mutation_test.py --repo ./click --tasks tasks --evidence evidence
```

Or run Harbor directly on any single task or full directory:

```bash
harbor lint tasks/<feature_id>                       # only expected advisory: shared-verifier
harbor run --path tasks/<feature_id> --agent nop     # must score 0.0
harbor run --path tasks/<feature_id> --agent oracle  # must score 1.0
harbor run --path tasks --agent oracle               # verify entire batch directory
```

---

## Inspection Workbench

**Live Demo:** [https://coding-task-factory.ai.studio](https://coding-task-factory.ai.studio)

The **Factory Floor** dashboard is a disk-first inspection workbench (`server.ts` + React 19 + Vite + Tailwind CSS v4) that reads real artifacts directly from `tasks/` and `evidence/` and never fabricates evidence. Sample simulation runs are explicitly stamped as sample data.

Run locally:

```bash
npm install
npm run dev   # http://localhost:3000
```

| Workbench View | Purpose |
| :--- | :--- |
| **Run a batch** | 8-station production line band, work-order config & fault drills, real disk loader (`tasks/tasks.jsonl`), and variation guard log. |
| **Variation map** | Task × `pallets/click` subsystem coverage matrix proving non-overlapping variation axes and module spread. |
| **Task packages** | Before/after (`nop` → `oracle`) reward proof, verdict checklist, self-healing solver timeline, Docker trial logs, and 10-file Harbor browser. |
| **Repository** | Pinned `pallets/click` metadata, exportable SVG pipeline diagram, `RepoAdapter` registry, 16 excluded Click areas, and AST module explorer. |
| **Pipeline tests** | Real `evidence/*` artifact viewer, offline/Docker/live Python test suite runner, and resilience fault drills. |
| **Source code** | Read-only browser for `pipeline/`, adapters, tests, and recorded fixtures with copy & download actions. |

---

## Offline Test Suite & CI

Run the full verification suite locally with **no Docker and no API key required**:

```bash
npm test                                   # 100 offline tests: pytest -q pipeline/tests_pipeline -m "not live and not docker"
npm run lint:py                            # ruff check pipeline scripts
npm run lint && npm run build              # TypeScript type-check (tsc --noEmit) + Vite production build
python3 pipeline/tests_pipeline/run_suite.py "not live and not docker"  # zero-dependency dashboard test runner
```

GitHub Actions (`.github/workflows/ci.yml`) executes all offline tests, Ruff linting, Harbor package schema/commit integrity checks, TypeScript checking, and the dashboard production build on every push.

---

## Documentation & Evidence

| Document | Contents |
| :--- | :--- |
| **[`docs/TECHNICAL.md`](docs/TECHNICAL.md)** | Deep-dive architecture, Mermaid sequence & adapter diagrams, `shared` verifier rationale, model choices, variation strategy, and `zod` / `jsoncpp` extension guide. |
| **[`agent.md`](agent.md)** | 5-minute verification checklist, pipeline map, non-negotiable task contracts, and judging criteria evidence index. |
| **[`SECURITY.md`](SECURITY.md)** | Environment-only secret handling, untrusted LLM edit sandboxing, HTTPS-only client rules, and Express server hardening. |
| **[`evidence/README.md`](evidence/README.md)** | Guide to Harbor lint logs, `nop`/`oracle` logs, rewards tables, mutation reports, and failure-fix logs. |
| **[`failure_cases/`](failure_cases/)** | Transparent archive of rejected tasks, raw Harbor logs, diagnoses, and the pipeline fixes they drove. |
| **[`LICENSE`](LICENSE)** | MIT License. |
