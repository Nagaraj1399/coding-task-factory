# Coding Task Factory — Technical Architecture & Design Decisions

This document describes the system architecture, 8-stage pipeline flow, dual-trial container verification sequence, design trade-offs, model choices, variation strategy, and repository-adapter extensibility of **Coding Task Factory** for the **Innodata AI Hackathon 2026 (Track 1)**.

---

## 1. System Architecture

Coding Task Factory is organized into four decoupled layers so that repository specifics, LLM synthesis, isolated container verification, and human/judge inspection can evolve independently without weakening benchmark guarantees:

<p align="center">
  <img src="diagrams/system-architecture.svg" alt="Coding Task Factory 4-layer system architecture" width="100%" />
</p>

```mermaid
flowchart TB
    subgraph L1["1. Operator, Scripts & CI Layer"]
        CLI["pipeline/cli.py<br/>generate · --append"]
        SCR["scripts/<br/>validate_with_harbor.sh · mutation_test.py"]
        CI["GitHub Actions<br/>pytest · ruff · tsc · build"]
    end

    subgraph L2["2. Core Factory Engine — pipeline/ (Python 3.11+ Stdlib)"]
        BATCH["batch.py<br/>Orchestrator & Variation Guard"]
        IDEATE["task_ideator.py<br/>Novelty & Scope Filter"]
        SOLVER["reference_solver.py + code_context.py<br/>Targeted AST & Safe Edits"]
        SCAF["scaffolder.py<br/>Harbor 0.25 10-File Writer"]
        VAL["validator.py<br/>JUnit P2P/F2P & Verdict Gate"]
        LLM["groq_client.py<br/>HTTPS-Only Gemini / Groq Client"]
        ADAPTER["adapters/ RepoAdapter Seam<br/>ClickAdapter (Active) · Zod · JsonCpp"]
    end

    subgraph L3["3. Isolated Execution & On-Disk Source of Truth"]
        DOCKER["Docker Engine + Harbor 0.25<br/>python:3.12-slim · pytest==9.2.0"]
        DISK[("On-Disk Artifacts<br/>tasks/ · evidence/ · failure_cases/")]
    end

    subgraph L4["4. Factory Floor Inspection Workbench"]
        API["server.ts (Express)<br/>Read-only Disk API + Security Headers"]
        UI["React 19 + Vite + Tailwind v4<br/>6 Factory Floor Views"]
    end

    CLI --> BATCH
    SCR --> DOCKER
    BATCH --> ADAPTER
    BATCH --> IDEATE --> SOLVER --> SCAF --> VAL
    IDEATE <--> LLM
    SOLVER <--> LLM
    VAL --> DOCKER --> DISK
    DISK --> API --> UI
```

---

## 2. 8-Stage Pipeline Flow

The factory executes an 8-stage deterministic-gated pipeline (matching both the standalone diagram below and the exportable SVG in the **Repository** workbench view):

<p align="center">
  <img src="diagrams/pipeline-flow.svg" alt="Coding Task Factory 8-stage pipeline flow" width="100%" />
</p>

```mermaid
flowchart LR
    A["01. Ideator<br/>ClickAdapter AST + LLM"] --> B["02. Novelty Check<br/>16 covered areas + scope"]
    B --> C["03. Variation Guard<br/>Canonical axis dedup"]
    C -. "duplicate / covered<br/>retry" .-> A
    C --> D["04. Reference Solver<br/>code_context.py + safe edits"]
    D --> E["05. Package Writer<br/>10-file Harbor 0.25 bundle"]
    E --> F["06. Docker Validation<br/>Real P2P/F2P JUnit discovery"]
    F -. "oracle / feature test fail<br/>traceback retry (<=3x)" .-> D
    F --> G["07. Harbor Gate & Lint<br/>nop=0.0 · oracle=1.0 · lint"]
    G --> H["08. Mutation Testing<br/>Fault injection audit"]

    style D fill:#DCE1EA,stroke:#16233A,color:#16233A
    style G fill:#DDF0E5,stroke:#1E7F4F,color:#0F4A2D
    style H fill:#DDF0E5,stroke:#1E7F4F,color:#0F4A2D
```

### Stage-by-Stage Responsibilities

1. **Ideator (`pipeline/task_ideator.py` + `pipeline/adapters/click_adapter.py`)**:
   - Inspects the target checkout (`pallets/click` at `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`) using Python's `ast` module, then sends a **compact** overview: public classes and functions per module (capped at ~3,000 characters), test files with counts only, the covered-areas list, and the axes already used in this batch. The idea prompt is ~1,500 tokens.
   - Prompts the model (default `gemini-3.8-flash`; Groq `openai/gpt-oss-120b` also supported) to propose a self-contained feature specification (`feature_id`, `title`, `context`, `varies_axis`, `requirements`, `acceptance_criteria`, `public_api_signatures`, `feature_test_ideas`, `regression_risk_notes`).
2. **Novelty Check (`pipeline/task_ideator.py`)**:
   - Enforces Track 1 scope rules deterministically before any code is generated: rejects bug-fix proposals, security exploits, network/credential dependencies, and features already covered by upstream Click (`CLICK_COVERED_FEATURE_AREAS`).
3. **Variation Guard (`pipeline/batch.py`)**:
   - Canonicalizes `varies_axis` (lowercase + whitespace collapse) and rejects duplicates against previously accepted tasks in the batch, retrying ideation up to `max_ideation_retries` before raising `VariationExhaustedError`.
4. **Reference Solver with Self-Healing Retries (`pipeline/reference_solver.py`)**:
   - **Targeted context (`pipeline/code_context.py`)**: indexes every class and function with `ast`, and sends only the symbols the task mentions (mentioned methods in full, other methods as one-line signatures), capped at ~16,000 characters. For click this cuts the solver prompt from ~126,000 tokens (whole package) to ~2,000-4,500 tokens.
   - **Edit format**: the model returns small search-and-replace edits (each `search` must match exactly once) plus `tests/test_feature_<feature_id>.py`; edits that do not apply are fed back to the model as a retry reason.
   - Synthesizes a clean unified diff (`solution/solution.patch`) against `base_commit`, and tests it inside a throwaway Docker container.
   - When an attempt fails, the exact pytest failure output is injected into the next retry prompt (up to `max_attempts`, default 3) so the solver repairs edge cases automatically (e.g., `maxsplit=1` on `KEY=VALUE`, or avoiding duplicate rows in `Group.format_commands`).
5. **Package Writer (`pipeline/scaffolder.py`)**:
   - Emits the exact 10-file Harbor `0.25.*` (`schema_version = "1.4"`) bundle:
     `instruction.md`, `task.toml`, `environment/Dockerfile`, `solution/solve.sh`, `solution/solution.patch`, `tests/test.sh`, `tests/test_feature_<feature_id>.py`, `tests/fail_to_pass.json`, `tests/pass_to_pass.json`, and `tests/compute_reward.py`.
   - Keeps `instruction.md` clean of internal factory metadata (no `Feature ID` or `Variation Axis` leakage) since `instruction.md` is the sole prompt given to evaluated agents.
6. **Docker Validation (`pipeline/validator.py`)**:
   - Builds the self-contained container image (`python:3.12-slim`, `git clone` + `git checkout <base_commit>`, `pip install --no-cache-dir -e . pytest==9.2.0`).
   - Runs `pytest -q -p no:cacheprovider --junitxml=/tmp/base.xml /app/tests` on the untouched container to record every passing test into `tests/pass_to_pass.json` (`2434` passing tests on Linux for Click at `cf19179e...`, with `24` skipped and `1` xfailed treated as neutral).
   - Runs baseline and oracle trials to record every feature test that transitions from failing (baseline) to passing (oracle) into `tests/fail_to_pass.json`.
   - Records any feature test that still fails with the reference solution in `reference_failing_feature_tests`. Such a test can never enter `fail_to_pass.json`, so without this check the behaviour it covers would silently go ungraded.
7. **Harbor `nop` / `oracle` & Lint Gate (`pipeline/validator.py` + `harbor` CLI)**:
   - Verifies `oracle reward == 1.0`, `baseline (nop) reward == 0.0`, 100% `pass_to_pass` baseline survival, and that every feature test passes with the reference (`all_feature_tests_pass_on_reference`). On failure the solver retries with the names of the failing tests.
   - Runs `harbor lint` and saves raw output to `evidence/<feature_id>/lint.txt`.
8. **Mutation Testing (`scripts/mutation_test.py` → `evidence/<feature_id>/mutation_report.json`)**:
   - Applies `solution/solution.patch` to a clean click checkout at the task's `base_commit`, then makes small faults in the lines the patch adds (flipped comparisons, `and`↔`or`, `True`↔`False`, negated `if`, `return None`, `raise` → `pass`). Mutants that do not compile are discarded.
   - Each mutant is judged by the graded tests in `fail_to_pass.json`: it is caught when at least one fails. The report also lists feature tests the unmutated reference fails. That check found 3 earlier tasks whose oracle 1.0 hid untested behaviour (see `failure_cases/run5_reference_fails_own_tests/`), which led to the validator check in step 6.

---

## 3. Dual-Trial Verification & Reward Scoring Sequence

Inside the shared-verifier container, `validator.py` and Harbor execute two isolated trials against the exact pinned commit to prove both **discriminability** (`nop == 0.0`) and **solvability without regressions** (`oracle == 1.0`):

```mermaid
sequenceDiagram
    autonumber
    participant Val as validator.py / Harbor
    participant Ctr as Docker Container (/app @ base_commit)
    participant Pytest as pytest --junitxml
    participant Reward as tests/compute_reward.py

    Note over Val,Ctr: Pass 1 — Baseline (nop) Trial (untouched /app)
    Val->>Ctr: Copy /tests/test_feature_<id>.py into /app/tests/
    Ctr->>Pytest: Run full Click + feature test suite (offline)
    Pytest-->>Reward: /tmp/pytest-results.xml (skips & xfails neutral)
    Reward-->>Val: /logs/verifier/reward.txt = 0.0 (all P2P pass, 0 F2P pass)

    Note over Val,Ctr: Pass 2 — Oracle Trial (reference solution applied)
    Val->>Ctr: Run /solution/solve.sh (git apply /solution/solution.patch)
    Val->>Ctr: Copy /tests/test_feature_<id>.py into /app/tests/
    Ctr->>Pytest: Run full Click + feature test suite (offline)
    Pytest-->>Reward: /tmp/pytest-results.xml
    Reward-->>Val: /logs/verifier/reward.txt = 1.0 (all P2P + all F2P pass)

    Note over Val: compute_verdict() Gate
    Val->>Val: Assert nop == 0.0, oracle == 1.0,<br/>P2P intact & reference_failing_feature_tests == 0
```

---

## 4. Key Design Decisions

### A. Why `[verifier] environment_mode = "shared"`

In `task.toml` (`schema_version = "1.4"`), `[verifier]` is configured as:

```toml
[verifier]
timeout_sec = 300
environment_mode = "shared"
```

Under Harbor 0.25, evaluated coding agents modify `/app` directly inside the task container. The verifier must execute `tests/test.sh` against that exact mutated `/app` working tree after copying `/tests/test_feature_<feature_id>.py` into `/app/tests/`. With an isolated verifier filesystem, `/app` would reset to the unmodified base commit and agent solutions could never be observed.

Because `harbor lint` emits an advisory `shared-verifier` check whenever `environment_mode = "shared"` is set, **`shared-verifier` is the sole permitted remaining `harbor lint` finding**. Any other finding fails the lint gate in `pipeline/validator.py` and is persisted to `evidence/<feature_id>/lint.txt`.

### B. Real Container Test Discovery (Zero AST Guessing)

Earlier prototypes used AST parsing to list test functions, which misses parametrized pytest node IDs (e.g., `tests.test_options::test_flag[True]`), platform-skipped tests, and xfailed tests. `pipeline/validator.py` instead runs pytest inside the built Docker image and parses JUnit XML directly, matching every test by exact `"<junit classname>::<junit name>"` keys.

### C. Partial Float Reward & Neutral Skip/Xfail Semantics

`tests/compute_reward.py` (stdlib-only, offline):
- Treats `<failure>` and `<error>` as failures.
- Treats `<skipped>` (covering `@pytest.mark.skip` and `@pytest.mark.xfail`) as **neutral** (neither pass nor fail), preventing the 24 skipped and 1 xfailed upstream Click tests on Linux from penalizing valid solutions.
- Removes the brittle `no_other_failures` rule.
- Returns `0.0` if **any** `pass_to_pass` test failed; otherwise writes `float(f2p_passed) / float(len(f2p))` (e.g. `1.0`, `0.5`, `0.0`) to `/logs/verifier/reward.txt`.
- Always exits `0` after writing `/logs/verifier/reward.txt` because Harbor reads the reward file rather than the script exit code.
- In `validator.py`, missing or non-float `reward.txt` parses as `None` (JSON `null`) to distinguish environment crashes from `0.0` baseline failures.

### D. Reproducible Container & Strict Commit Pinning

- `PipelineConfig` and `ClickAdapter` enforce an exact 40-character hexadecimal `base_commit` (`cf19179e8e2fd54c601378cec9e0d21bb12b6fb1`).
- `ClickAdapter.summarize()` runs `git -C <repo_root> rev-parse HEAD` and fails loudly with `ConfigError` and the exact `git checkout` command if the local clone is on a different commit.
- `environment/Dockerfile` clones `https://github.com/pallets/click.git`, checks out `base_commit`, and pins `pytest==9.2.0` (`[environment] build_timeout_sec = 900`). Runtime tests require zero network access.
- `solution/solve.sh` contains strictly `cd /app && git apply /solution/solution.patch`.

---

## 5. Assumptions

- **Container Runtime**: Docker Engine / Desktop is running locally with Linux container support (`python:3.12-slim`).
- **Offline Verification**: All generated tasks and tests execute strictly offline inside the built container; network access is used only during `docker build` (`git clone` and `pip install`).
- **Local Checkout Integrity**: The operator clones `pallets/click` locally and checks out `cf19179e8e2fd54c601378cec9e0d21bb12b6fb1` before running `pipeline/cli.py generate`.
- **Single-Prompt Isolation**: Evaluated agents see only `instruction.md` and `/app`; `solution/` and `tests/` are withheld until verification.

---

## 6. Reused Components

- **Python 3.11+ Standard Library**: `urllib.request`, `ast`, `tomllib`, `difflib`, `xml.etree.ElementTree`, `subprocess`, `dataclasses` — zero third-party Python package dependencies in `pipeline/`.
- **Harbor `0.25.*`**: Task package specification (`schema_version = "1.4"`), `harbor lint`, and `harbor run` (`nop` / `oracle` agents).
- **Click & Pytest (`pytest==9.2.0`)**: Upstream `pallets/click` test suite (2434 passing tests on Linux) and `click.testing.CliRunner` for deterministic in-process CLI invocation tests.
- **Inspection Workbench**: Express (`server.ts`) + React 19 + Vite + Tailwind CSS v4 dashboard reading real `tasks.jsonl`, `validation_report.json`, and `evidence/*` files directly from disk.

---

## 7. Model Choices

### Runtime Pipeline LLM (Task Ideation & Reference Generation)
- **Default model**: `gemini-3.8-flash` through Gemini's OpenAI-compatible endpoint (`GEMINI_API_KEY`).
- **Alternative**: `openai/gpt-oss-120b` on Groq (`GROQ_API_KEY`, `--provider groq`). Groq's free tier allows 8,000 tokens per minute, which the original whole-repository prompts exceeded; that is why prompts were made compact and Gemini became the default.
- **Client (`pipeline/groq_client.py`)**: provider chosen by `LLM_PROVIDER` or by which key is set; `LLM_MODEL` / `--model` override the model; HTTP 429 rate limits are waited out (using `Retry-After` or the "try again in Ns" hint) without using up retries; HTTP 413 stops with an explanation; 5xx errors back off and retry; JSON is extracted even when the reply wraps it in code fences or prose.

### Engineering & Build Agents
- **Coding Agents**: Built and iteratively hardened with AI coding assistants (Gemini / Claude / Codex-class coding agents) to design the Harbor 0.25 scaffolder, write the offline verification suite, debug real `pallets/click` JUnit XML skip/xfail edge cases, and build the inspection dashboard. Every generated pipeline invariant is backed by deterministic automated tests (`pipeline/tests_pipeline/run_suite.py`).

---

## 8. Variation Strategy

Generating 5 benchmark tasks against a single library (`pallets/click`) risks producing minor variations of the same option flag. The factory enforces structural diversity through three layered mechanisms:

1. **Upstream Exclusion (`CLICK_COVERED_FEATURE_AREAS`)**: 16 already-implemented Click capabilities (basic decorators, envvars, prompts, ANSI styling, progress bars, shell completion, chaining, `CliRunner`, deprecated flags, `ParameterSource`, etc.) are explicitly injected into the ideator prompt and checked programmatically so tasks do not reinvent existing Click features.
2. **Canonical Axis Guard (`batch.py`)**: Every accepted task claims a normalized `variation_axis` (e.g., `option-exclusivity-constraints`, `group-subcommand-aliasing`, `error-ux-fuzzy-suggestions`, `custom-structured-param-type`, `help-formatter-option-panels`). Case/whitespace collisions are rejected automatically and retried.
3. **Multi-Subsystem Click Coverage (Variation Map)**: Tasks target orthogonal Click subsystems across `src/click/core.py` (Option parsing constraints, Group subcommand dispatch, Group error/fuzzy resolution), `src/click/types.py` + `src/click/__init__.py` (structured `ParamType` conversion), and `src/click/formatting.py` (help panel sectioning), visualized directly in the dashboard's **Variation map** view.

---

## 9. Multi-Repository Extensibility (`RepoAdapter` Seam)

Core pipeline modules (`task_ideator.py`, `reference_solver.py`, `batch.py`, `scaffolder.py`, `validator.py`, `cli.py`) never hardcode `pallets/click` internals. All repository-specific discovery lives behind the single-method `RepoAdapter` protocol (`pipeline/adapters/base.py`) and registry (`pipeline/adapters/__init__.py`):

```python
class RepoAdapter(Protocol):
    name: str
    def summarize(self, repo_root: str) -> RepoSummary: ...
```

```mermaid
flowchart LR
    Core["Core Factory Pipeline<br/>batch · ideator · solver · scaffolder · validator"] --> Proto{{"RepoAdapter Protocol<br/>summarize(repo_root) -> RepoSummary"}}
    Proto --> Click["ClickAdapter (Active)<br/>pallets/click · Python AST + pytest"]
    Proto -.-> Zod["ZodAdapter (Planned)<br/>colinhacks/zod · TS AST + Vitest JUnit"]
    Proto -.-> JsonCpp["JsonCppAdapter (Planned)<br/>jsoncpp · C++ headers + CTest JUnit"]
    Proto --> Demo["ShelfKeeperAdapter (Test Fixture)<br/>sample_repo/ · offline unit tests only"]

    style Click fill:#DDF0E5,stroke:#1E7F4F,color:#0F4A2D
    style Proto fill:#DCE1EA,stroke:#2C4A7A,color:#16233A
```

### Switching to Other Track 1 Permitted Repositories

Because `PipelineConfig` already parameterizes `repo_url`, `base_commit`, `license`, `language`, `package_dir`, `test_dir`, and `test_command`, supporting the other two Innodata Track 1 repositories requires adding only a new adapter class and language Dockerfile/test runner template:

| Target Repo | Adapter Key | `language` | Source / Test Discovery (`summarize()`) | Container Build & Test Command |
| :--- | :--- | :--- | :--- | :--- |
| **`pallets/click`** (implemented) | `click` | `python` | Python `ast` over `src/click/*.py` + `tests/test_*.py` + `CLICK_COVERED_FEATURE_AREAS` | `python:3.12-slim`, `pip install -e . pytest==9.2.0`, `pytest --junitxml=...` |
| **`colinhacks/zod`** | `zod` | `typescript` | Parse `src/types.ts`, `src/helpers/*.ts`, `src/__tests__/*.test.ts` (TS compiler API or regex exports) + Zod covered areas | `node:22-slim`, `npm ci`, `npx vitest run --reporter=junit --outputFile=/tmp/results.xml` |
| **`open-source-parsers/jsoncpp`** | `jsoncpp` | `cpp` | Scan `include/json/*.h`, `src/lib_json/*.cpp`, `src/test_lib_json/*.cpp` + JsonCpp covered areas | `gcc:14` + `cmake`, `cmake -B build && cmake --build build`, `ctest --output-junit /tmp/results.xml` |

In all three cases:
- `tests/compute_reward.py` works unchanged because pytest, Vitest, and CTest all emit standard JUnit XML `<testcase classname="..." name="...">` reports.
- `solution/solve.sh` works unchanged (`cd /app && git apply /solution/solution.patch`).
- `task_ideator.py`, `batch.py`, `variation_guard`, and the dashboard's **Task packages** / **Variation map** views operate transparently over the same `RepoSummary` and `tasks.jsonl` contracts.
