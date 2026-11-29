<div align="center">

# 🏭 Coding Task Factory

### Turn any Python repository into validated, Harbor-format coding benchmark tasks — automatically.

LLM-generated tasks, self-healing reference solutions, and Docker-verified Oracle vs Baseline trials.
No task ships as `PASS` unless it is actually solvable **and** its test actually discriminates.

![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-Vite-3178C6?logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Validated-2496ED?logo=docker&logoColor=white)
![Groq](https://img.shields.io/badge/LLM-Groq%20gpt--oss--120b-F55036)
![Tests](https://img.shields.io/badge/tests-29%20offline%20passing-brightgreen)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)

[**Live Demo**](https://ais-pre-mq3jpi5ugamrmq4vghjzs5-768638291685.asia-east1.run.app) · [**Agent Evaluation Guide**](agent.md) · [**Report Bug**](https://github.com/Nagaraj1399/coding-task-factory/issues)

</div>

---

## 📌 Table of Contents

- [The Problem](#-the-problem)
- [Our Solution](#-our-solution)
- [Key Features](#-key-features)
- [System Architecture](#️-system-architecture)
- [Pipeline Flow](#-pipeline-flow)
- [Generated Task Format](#-generated-task-format-harbor)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Testing](#-testing)
- [What Makes It Stand Out](#-what-makes-it-stand-out)
- [Roadmap](#️-roadmap)
- [Team](#-team)

---

## 🎯 The Problem

Benchmarks for AI coding agents need a steady supply of realistic, **verified** tasks built on real codebases. Writing them by hand is slow, and LLM-generated tasks are often broken: the reference solution doesn't pass its own tests, the tests pass even without the feature, or every task tests the same thing.

A broken task silently corrupts every score built on top of it.

## 💡 Our Solution

**Coding Task Factory** is a pipeline that reads a target repository, asks an LLM to propose distinct feature tasks, generates a reference implementation plus a pytest feature test, and then **proves** each task in Docker:

- **Oracle trial:** reference solution applied → test suite must pass.
- **Baseline trial:** original commit untouched → feature test must fail.

If the Oracle fails, the failure output is fed back to the LLM and the solution is regenerated (self-healing). Tasks that still fail are flagged `UNVERIFIED`, never `PASS`.

It ships as a **Python CLI** (`ictf generate`) and a **React dashboard** for exploring the pipeline, inspecting generated tasks, and running the hardening test suite.

---

## ✨ Key Features

- 🧠 **AST-based repo analysis**: extracts modules, top-level definitions, the git commit SHA, and existing test names.
- 🎲 **Enforced variation**: every task in a batch must have a unique `varies_axis` (case- and whitespace-insensitive); duplicates are retried, then rejected with `VariationExhaustedError`.
- 🔁 **Self-healing reference generation**: up to 3 attempts, each fed the previous Oracle/Baseline failure output.
- 🐳 **Docker Oracle vs Baseline validation**: confirms each task is solvable *and* that its test discriminates.
- 🚦 **Honest verdicts**: the CLI summary table marks failures `UNVERIFIED`; results are also written to `tasks.jsonl`.
- ⚛️ **Atomic scaffolding**: each task is built in a staging directory and swapped in, so re-runs never leave a half-written task.
- 🛡️ **Resilient LLM client**: exponential backoff, JSON fence repair, no retries on deterministic 4xx errors, and typed `GroqError`s.
- 🔌 **Adapter architecture**: pluggable `RepoAdapter` protocol to target new repositories without touching the core pipeline.
- 📊 **Interactive dashboard**: Batch Generator, Harbor Inspector, Adapter & Repo, Hardening Suite, and Python Modules views.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    subgraph UI["React Dashboard (Vite + Tailwind)"]
        BG["Batch Generator"]
        HI["Harbor Inspector"]
        AR["Adapter & Repo"]
        HS["Hardening Suite"]
        PM["Python Modules"]
    end

    subgraph API["Express Server (server.ts)"]
        E1["/api/config/validate"]
        E2["/api/batch/run"]
        E3["/api/resilience/run-all"]
        E4["/api/tests/run-python"]
        E5["/api/pipeline/files"]
    end

    subgraph PIPE["Python Pipeline (pipeline/)"]
        CLI["cli.py — ictf generate"]
        CFG["ictf_config.py"]
        BATCH["batch.py"]
        ADP["adapters/"]
        RA["repo_analyzer.py"]
        TI["task_ideator.py"]
        RS["reference_solver.py"]
        SC["scaffolder.py"]
        VA["validator.py"]
        GC["groq_client.py"]
    end

    GROQ[("Groq API<br/>openai/gpt-oss-120b")]
    DOCKER[("Docker Engine")]
    REPO[("Target repo<br/>sample_repo/")]
    OUT[("Harbor tasks<br/>+ tasks.jsonl")]

    UI --> API
    E4 -->|"python3 run_suite.py"| PIPE
    E5 -->|"reads source"| PIPE
    CLI --> CFG --> BATCH
    BATCH --> ADP --> RA --> REPO
    BATCH --> TI --> GC
    BATCH --> RS --> GC
    RS --> SC
    RS --> VA --> DOCKER
    GC --> GROQ
    BATCH --> SC --> OUT
```

| Component | Responsibility |
|---|---|
| `cli.py` | `ictf generate` entrypoint: TOML or flag config, Docker preflight, summary table, `tasks.jsonl` |
| `ictf_config.py` | Typed `PipelineConfig` loaded from TOML with validation (`ConfigError`) |
| `batch.py` | Orchestrates the batch: variation enforcement, reference generation, atomic scaffolding |
| `adapters/` | `RepoAdapter` protocol + registry (`shelfkeeper_demo`) |
| `repo_analyzer.py` | AST overview, module sources, commit SHA, existing test names as used axes |
| `task_ideator.py` | Asks the LLM for one non-overlapping task spec in strict JSON |
| `reference_solver.py` | Self-healing loop: generate → scaffold → validate → feed back failures |
| `scaffolder.py` | Writes the Harbor task directory |
| `validator.py` | Builds the image and runs Oracle + Baseline trials in Docker |
| `groq_client.py` | Raw `urllib` Groq client with retries and JSON repair |
| `server.ts` | Express API + Vite middleware serving the dashboard |

> **Note:** The dashboard's Batch Generator runs a deterministic simulation of the pipeline (built from `src/data/sampleRepo.ts`) so evaluators can explore it without API keys or Docker. The **Hardening Suite** runs the real Python test suite on the server, and the **Python Modules** view shows the live pipeline source from disk. Real task generation runs through the CLI.

---

## 🔄 Pipeline Flow

```mermaid
flowchart TD
    A["ictf generate"] --> B{"Config valid?"}
    B -- No --> X1["ConfigError, exit 1"]
    B -- Yes --> C{"Docker available?"}
    C -- No --> X2["DockerUnavailableError, exit 1"]
    C -- Yes --> D["Adapter: analyze repo<br/>AST + commit SHA + used axes"]
    D --> E["Task Ideator proposes spec"]
    E --> F{"varies_axis unique?"}
    F -- "No, retries left" --> E
    F -- "No, retries exhausted" --> X3["VariationExhaustedError"]
    F -- Yes --> G["Reference Solver generates<br/>files + feature test"]
    G --> H["Scaffold trial task"]
    H --> I["Docker: Oracle + Baseline trials"]
    I --> J{"Oracle passes?"}
    J -- "No, attempts left" --> K["Feed failure output back"] --> G
    J -- "No, attempts exhausted" --> L["Mark UNVERIFIED"]
    J -- Yes --> M["Mark PASS"]
    L --> N["Atomic scaffold into out dir"]
    M --> N
    N --> O{"More tasks?"}
    O -- Yes --> E
    O -- No --> P["Summary table + tasks.jsonl"]
```

### Validation sequence (per attempt)

```mermaid
sequenceDiagram
    participant RS as Reference Solver
    participant LLM as Groq LLM
    participant SC as Scaffolder
    participant V as Validator
    participant D as Docker

    RS->>LLM: spec + repo summary (+ previous failure)
    LLM-->>RS: JSON {files, feature_test_code}
    RS->>SC: scaffold task into temp dir
    RS->>V: validate_task(task_dir)
    V->>D: docker build environment/Dockerfile
    V->>D: Oracle trial (reference applied) → pytest
    D-->>V: exit code + output
    V->>D: Baseline trial (untouched repo) → pytest
    D-->>V: exit code + output
    V-->>RS: verdict + validation_report.json
    alt task_is_solvable
        RS-->>RS: return verified = true
    else Oracle failed
        RS-->>RS: retry with failure output
    end
```

---

## 📦 Generated Task Format (Harbor)

```text
tasks/<feature_id>/
├── instruction.md          # Title, variation axis, requirements, acceptance criteria, risk notes
├── task.toml               # feature_id, varies_axis, base_commit, verifier reward path
├── environment/
│   ├── Dockerfile          # python:3.11-slim + pytest
│   └── repo/               # Snapshot of the target repo
├── solution/
│   ├── solve.sh            # Copies reference files into /app
│   └── reference/          # LLM-generated reference implementation
└── tests/
    ├── test.sh             # Runs pytest, writes 1/0 to /logs/verifier/reward.txt
    └── feature_test.py     # Generated feature test
```

| Verdict field | Meaning |
|---|---|
| `task_is_solvable` | Oracle trial passed with the reference applied |
| `feature_test_discriminates` | Baseline fails **and** Oracle passes |
| `regression_isolated` | Existing tests still pass with the reference applied |

---

## 🧰 Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Pipeline | Python 3.11+ (stdlib only) | Analysis, orchestration, scaffolding |
| LLM | Groq API, `openai/gpt-oss-120b` | Task ideation and reference generation |
| Sandbox | Docker | Isolated Oracle and Baseline trials |
| Testing | pytest (with markers `docker`, `live`) | Pipeline test suite |
| Frontend | React 19, Vite, Tailwind CSS 4, Motion, lucide-react | Dashboard UI |
| Backend | Express + tsx | API and dev server |
| Language | TypeScript | Frontend and server |

---

## 📂 Project Structure

```text
coding-task-factory/
├── agent.md                   # AI evaluator & judging criteria brief
├── README.md                  # Project documentation
├── LICENSE                    # MIT License
├── pipeline/                  # Python task factory
│   ├── cli.py                 # `ictf generate` CLI
│   ├── ictf_config.py         # Typed TOML config
│   ├── batch.py               # Batch orchestration
│   ├── repo_analyzer.py       # AST repo summary
│   ├── task_ideator.py        # LLM task proposals
│   ├── reference_solver.py    # Self-healing reference loop
│   ├── scaffolder.py          # Harbor task writer
│   ├── validator.py           # Docker Oracle/Baseline trials
│   ├── groq_client.py         # Resilient Groq client
│   ├── adapters/              # RepoAdapter protocol + registry
│   └── tests_pipeline/        # pytest suite, run_suite.py & Groq fixtures
├── sample_repo/               # Demo target: ShelfKeeper inventory CLI
├── src/                       # React dashboard
│   ├── components/            # Batch, Inspector, Adapter, Hardening, Source views
│   ├── data/                  # Sample repo + pipeline module metadata
│   └── types/factory.ts       # Shared types
├── server.ts                  # Express API + Vite middleware
└── package.json
```

---

## 🚀 Getting Started

### Prerequisites

- Python **3.11+** (uses `tomllib`)
- Node.js **20+** and npm
- Docker (running), required for real generation
- A Groq API key, required for real generation

### 1. Clone

```bash
git clone https://github.com/Nagaraj1399/coding-task-factory.git
cd coding-task-factory
```

### 2. Run the dashboard

```bash
npm install
npm run dev
# → http://localhost:3000
```

### 3. Generate real tasks with the CLI

```bash
pip install pytest
export GROQ_API_KEY="your_groq_key"

cd pipeline
python cli.py generate --repo ../sample_repo --count 3 --out ../tasks
```

Or use a TOML config:

```toml
# pipeline.toml
repo_root = "../sample_repo"
package_dir = "shelfkeeper"
test_dir = "tests"
task_count = 3
model = "openai/gpt-oss-120b"
out_dir = "../tasks"
max_ideation_retries = 3
adapter = "shelfkeeper_demo"
```

```bash
python cli.py generate --config pipeline.toml
```

Example output:

```text
feature_id                  | varies_axis               | verified | attempts
----------------------------+---------------------------+----------+---------
feat_csv_valuation_export   | export-formats-csv        | PASS     | 1
feat_low_stock_alerts       | threshold-alerting        | PASS     | 2
feat_batch_json_import      | bulk-ingestion-atomicity  | PASS     | 1
```

### CLI options

| Flag | Default | Description |
|---|---|---|
| `--config` | none | Path to a TOML config (alternative to `--repo`) |
| `--repo` | none | Path to the target git repository |
| `--package-dir` | `shelfkeeper` | Package directory relative to the repo root |
| `--test-dir` | `tests` | Test directory relative to the repo root |
| `--count` | `3` | Number of tasks to generate |
| `--out` | `tasks` | Output directory |
| `--model` | `openai/gpt-oss-120b` | Groq model ID |
| `--adapter` | `shelfkeeper_demo` | Repository adapter |
| `--max-ideation-retries` | `3` | Retries on duplicate variation axes |

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | For CLI generation | Groq API key used by the Python pipeline |

---

## 🧪 Testing

```bash
cd pipeline

# Offline suite (with pytest): no API key or Docker needed
python -m pytest -m "not live and not docker" -v

# Offline suite (zero-dependency runner when pytest is not installed)
python3 tests_pipeline/run_suite.py "not live and not docker"

# Docker-dependent tests
python -m pytest -m docker -v

# Full live end-to-end run (needs GROQ_API_KEY + Docker)
python -m pytest -m live -v
```

The offline suite covers config validation, CLI behaviour, the Groq client (HTTP 500 retry, 4xx fail-fast, non-JSON responses), duplicate-axis rejection, the self-healing solver, adapters, and batch orchestration, using recorded fixtures in `tests_pipeline/fixtures/groq/` (`29 passed, 0 failed`).

---

## 🏆 What Makes It Stand Out

- **Trust over volume.** Every task is checked in two directions: the solution must pass, and the unmodified code must fail. Unverified tasks are labelled as such instead of being hidden.
- **Self-correcting, not one-shot.** Real Docker test output goes back into the LLM prompt, so the pipeline fixes its own mistakes.
- **Built for failure modes.** Malformed LLM JSON, duplicate tasks, missing Docker, and interrupted re-runs each have an explicit, tested behaviour.
- **Zero heavy dependencies.** The pipeline runs on the Python standard library plus pytest; Docker is the only runtime requirement.
- **Ready to retarget.** New repositories plug in through the adapter registry.

---

## 🛣️ Roadmap

- [ ] Adapters for additional real-world repositories
- [ ] Pluggable sandbox backends besides local Docker
- [ ] Connect the dashboard's Batch Generator to the live Python pipeline
- [ ] Parallel task generation and validation
- [ ] Export to additional benchmark formats

---

## 👥 Team

| Name | Role | GitHub |
|---|---|---|
| Nagaraj | Creator & Lead Engineer | [@Nagaraj1399](https://github.com/Nagaraj1399) |

---

## 📄 License

Distributed under the [MIT License](LICENSE).

## 🙏 Acknowledgements

- [Groq](https://groq.com) for fast LLM inference
- The Harbor task format for benchmark structure

<div align="center">

**If this project helped you, consider giving it a ⭐**

</div>
