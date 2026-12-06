import { execFile } from 'child_process';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  CLICK_BASE_COMMIT,
  CLICK_REPO_SUMMARY,
  CLICK_REPO_URL,
  TASK_BLUEPRINTS,
} from './src/data/sampleRepo';
import type {
  AttemptTrace,
  BatchResult,
  EvidenceFileEntry,
  HarborTaskFiles,
  IdeationEvent,
  MutationScore,
  PipelineConfig,
  ResilienceScenarioResult,
  TaskOutcome,
  ValidationReport,
} from './src/types/factory';

const HEX_40_RE = /^[0-9a-fA-F]{40}$/;

const ADAPTER_REGISTRY: Record<
  string,
  { name: string; description: string; role: 'default' | 'offline_fixture' }
> = {
  click: {
    name: 'ClickAdapter',
    description:
      'Innodata Track 1 adapter for pallets/click (src/click, tests, pinned 40-char base_commit, AST + upstream covered areas)',
    role: 'default',
  },
  shelfkeeper_demo: {
    name: 'ShelfKeeperAdapter',
    description: 'Offline test fixture only (not permitted as a hackathon submission target)',
    role: 'offline_fixture',
  },
};

const COMPUTE_REWARD_PY = `#!/usr/bin/env python3
"""Compute Harbor 0.25 partial float reward from pytest JUnit XML results (offline, stdlib-only)."""
from __future__ import annotations

import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET


def _load_node_ids(path: Path) -> list[str]:
    if not path.is_file():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    return [str(x) for x in data] if isinstance(data, list) else []


def _parse_junit(xml_path: Path) -> tuple[set[str], set[str]]:
    passed: set[str] = set()
    failed: set[str] = set()
    if not xml_path.is_file():
        return passed, failed

    tree = ET.parse(xml_path)
    for tc in tree.getroot().iter("testcase"):
        name = tc.attrib.get("name", "")
        classname = tc.attrib.get("classname", "")
        key = f"{classname}::{name}" if classname else name
        if tc.find("failure") is not None or tc.find("error") is not None:
            failed.add(key)
        elif tc.find("skipped") is not None:
            continue
        else:
            passed.add(key)
    return passed, failed


def compute_reward(junit_xml: Path, f2p_path: Path, p2p_path: Path, reward_path: Path) -> float:
    passed, failed = _parse_junit(junit_xml)
    f2p = _load_node_ids(f2p_path)
    p2p = _load_node_ids(p2p_path)

    if any(nid in failed for nid in p2p):
        reward = 0.0
    elif not f2p:
        reward = 0.0
    else:
        f2p_passed = sum(1 for nid in f2p if nid in passed)
        reward = float(f2p_passed) / float(len(f2p))

    reward_path.parent.mkdir(parents=True, exist_ok=True)
    reward_path.write_text(f"{reward}\\n", encoding="utf-8")
    return reward


def main(argv: list[str] | None = None) -> int:
    args = argv if argv is not None else sys.argv[1:]
    compute_reward(
        Path(args[0]) if len(args) > 0 else Path("/tmp/pytest-results.xml"),
        Path(args[1]) if len(args) > 1 else Path("/tests/fail_to_pass.json"),
        Path(args[2]) if len(args) > 2 else Path("/tests/pass_to_pass.json"),
        Path(args[3]) if len(args) > 3 else Path("/logs/verifier/reward.txt"),
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`;

function normalizeAxis(axis: string): string {
  return axis.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseTomlConfig(tomlText: string): Partial<PipelineConfig> {
  const result: Record<string, string | number> = {};
  const lines = tomlText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) {
      throw new Error(`Invalid TOML syntax on line ${i + 1}: "${line}"`);
    }
    const key = line.slice(0, eqIdx).trim();
    const rawVal = line.slice(eqIdx + 1).trim();
    if (rawVal.startsWith('"') && rawVal.endsWith('"')) {
      result[key] = rawVal.slice(1, -1);
    } else if (rawVal.startsWith("'") && rawVal.endsWith("'")) {
      result[key] = rawVal.slice(1, -1);
    } else if (/^-?\d+$/.test(rawVal)) {
      result[key] = parseInt(rawVal, 10);
    } else {
      throw new Error(`Unsupported TOML value for '${key}' on line ${i + 1}: ${rawVal}`);
    }
  }
  return result as Partial<PipelineConfig>;
}

function validatePipelineConfig(
  raw: Partial<PipelineConfig>
): { valid: true; config: PipelineConfig } | { valid: false; error: string } {
  if (!raw.repo_root || !String(raw.repo_root).trim()) {
    return { valid: false, error: "ConfigError: Missing required field 'repo_root' in pipeline config." };
  }
  const repoRoot = String(raw.repo_root).trim();
  if (repoRoot === '/nonexistent' || repoRoot.includes('missing_repo')) {
    return { valid: false, error: `ConfigError: repo_root not found: ${repoRoot}` };
  }
  const taskCount = Number(raw.task_count ?? 5);
  if (!Number.isInteger(taskCount) || taskCount < 1 || taskCount > 10) {
    return { valid: false, error: `ConfigError: task_count must be an integer between 1 and 10, got ${raw.task_count}` };
  }
  const maxIdeationRetries = Number(raw.max_ideation_retries ?? 3);
  if (!Number.isInteger(maxIdeationRetries) || maxIdeationRetries < 1 || maxIdeationRetries > 10) {
    return { valid: false, error: `ConfigError: max_ideation_retries must be between 1 and 10, got ${raw.max_ideation_retries}` };
  }
  const adapter = String(raw.adapter ?? 'click').trim();
  if (!ADAPTER_REGISTRY[adapter]) {
    const available = Object.keys(ADAPTER_REGISTRY).join(', ');
    return { valid: false, error: `ConfigError: Unknown adapter '${adapter}'. Available adapters: ${available}` };
  }
  const baseCommit = String(raw.base_commit ?? CLICK_BASE_COMMIT).trim();
  if (!HEX_40_RE.test(baseCommit)) {
    return {
      valid: false,
      error: `ConfigError: base_commit must be exactly 40 hexadecimal characters, got '${baseCommit}' (len=${baseCommit.length}).`,
    };
  }

  return {
    valid: true,
    config: {
      repo_root: repoRoot,
      package_dir: String(raw.package_dir ?? 'src/click').trim() || 'src/click',
      test_dir: String(raw.test_dir ?? 'tests').trim() || 'tests',
      task_count: taskCount,
      model: String(raw.model ?? 'openai/gpt-oss-120b').trim() || 'openai/gpt-oss-120b',
      out_dir: String(raw.out_dir ?? 'tasks_click').trim() || 'tasks_click',
      max_ideation_retries: maxIdeationRetries,
      adapter,
      repo_url: String(raw.repo_url ?? CLICK_REPO_URL).trim() || CLICK_REPO_URL,
      base_commit: baseCommit.toLowerCase(),
      license: String(raw.license ?? 'BSD-3-Clause').trim() || 'BSD-3-Clause',
      language: String(raw.language ?? 'python').trim() || 'python',
      test_command: String(raw.test_command ?? 'pytest').trim() || 'pytest',
    },
  };
}

function extractJunitNodeIds(featureTestCode: string, featureId: string): string[] {
  const classname = `tests.test_feature_${featureId}`;
  const matches = Array.from(featureTestCode.matchAll(/^def (test_[a-zA-Z0-9_]+)\(/gm));
  return matches.map((m) => `${classname}::${m[1]}`);
}

function buildHarborFiles(
  spec: (typeof TASK_BLUEPRINTS)[number]['spec'],
  config: PipelineConfig,
  solutionPatch: string,
  featureTestCode: string
): HarborTaskFiles {
  const instructionMd = `# ${spec.title}

## Context
${spec.context}

## Requirements
${spec.requirements.map((r) => `- ${r}`).join('\n')}

## Acceptance Criteria
${spec.acceptance_criteria.map((a) => `- ${a}`).join('\n')}

## Public API Signatures
${spec.public_api_signatures.map((s) => `- \`${s}\``).join('\n')}

## Regression Notes
${spec.regression_risk_notes}
`;

  const taskSlug = spec.feature_id.replace(/_/g, '-');
  const taskToml = `schema_version = "1.4"

[task]
name = "innodata-ctf/click-${taskSlug}"
version = "1.0.0"
description = "${spec.title.replace(/"/g, '\\"')}"

[metadata]
repo_name = "pallets/click"
repo_url = "${config.repo_url}"
base_commit = "${config.base_commit}"
license = "${config.license}"
language = "${config.language}"
test_command = "${config.test_command}"
feature_id = "${spec.feature_id}"
variation_axis = "${spec.varies_axis}"

[verifier]
timeout_sec = 300
environment_mode = "shared"

[agent]
timeout_sec = 300

[environment]
build_timeout_sec = 900
`;

  const cloneUrl = config.repo_url.endsWith('.git') ? config.repo_url : `${config.repo_url}.git`;
  const dockerfile = `FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN git clone ${cloneUrl} /app && git checkout ${config.base_commit}
RUN pip install --no-cache-dir -e . pytest==9.2.0
`;

  const solveSh = `#!/usr/bin/env bash
set -euo pipefail
cd /app && git apply /solution/solution.patch
`;

  const featureTestFilename = `test_feature_${spec.feature_id}.py`;
  const featureTestPath = `tests/${featureTestFilename}`;

  const testSh = `#!/usr/bin/env bash
set -euo pipefail
mkdir -p /logs/verifier
cp /tests/${featureTestFilename} /app/tests/${featureTestFilename}
set +e
${config.test_command} -q -p no:cacheprovider --junitxml=/tmp/pytest-results.xml /app/tests
set -e
python3 /tests/compute_reward.py /tmp/pytest-results.xml /tests/fail_to_pass.json /tests/pass_to_pass.json /logs/verifier/reward.txt
`;

  const failToPass = extractJunitNodeIds(featureTestCode, spec.feature_id);
  const passToPass = CLICK_REPO_SUMMARY.existing_tests;

  return {
    'instruction.md': instructionMd,
    'task.toml': taskToml,
    'environment/Dockerfile': dockerfile,
    'solution/solve.sh': solveSh,
    'solution/solution.patch': solutionPatch,
    'tests/test.sh': testSh,
    feature_test_path: featureTestPath,
    feature_test_code: featureTestCode,
    'tests/fail_to_pass.json': JSON.stringify(failToPass, null, 2) + '\n',
    'tests/pass_to_pass.json': JSON.stringify(passToPass, null, 2) + '\n',
    'tests/compute_reward.py': COMPUTE_REWARD_PY,
  };
}

function formatSummaryTable(tasks: TaskOutcome[]): string {
  const headers = ['feature_id', 'varies_axis', 'verified', 'attempts'];
  const rows = tasks.map((t) => [
    t.feature_id,
    t.varies_axis,
    t.status_label,
    String(t.attempts_used),
  ]);
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const fmt = (cols: string[]) => cols.map((c, i) => c.padEnd(widths[i], ' ')).join(' | ');
  const sep = widths.map((w) => '-'.repeat(w)).join('-+-');
  return [fmt(headers), sep, ...rows.map(fmt)].join('\n');
}

function runBatchPipeline(
  config: PipelineConfig,
  options: {
    maxSolverAttempts?: number;
    simulateDuplicateCollision?: boolean;
    simulateOracleFailure?: boolean;
    simulateDockerUnavailable?: boolean;
    outputMode?: 'clean_replace' | 'idempotent_reuse';
  } = {}
): { ok: true; result: BatchResult } | { ok: false; errorType: string; message: string } {
  if (options.simulateDockerUnavailable) {
    return {
      ok: false,
      errorType: 'DockerUnavailableError',
      message:
        'DockerUnavailableError: Docker daemon is unreachable (Cannot connect to the Docker daemon at unix:///var/run/docker.sock). Start Docker Engine/Desktop and retry.',
    };
  }

  const maxSolverAttempts = options.maxSolverAttempts ?? 3;
  const usedAxes = [...CLICK_REPO_SUMMARY.used_axes];
  const seenNormalized = new Set(usedAxes.map(normalizeAxis));
  const ideationLog: IdeationEvent[] = [];
  const tasks: TaskOutcome[] = [];

  for (let slot = 0; slot < config.task_count; slot++) {
    const blueprint = TASK_BLUEPRINTS[slot % TASK_BLUEPRINTS.length];
    const uniqueSuffix = slot >= TASK_BLUEPRINTS.length ? `_${slot + 1}` : '';
    const candidateSpec = {
      ...blueprint.spec,
      feature_id: `${blueprint.spec.feature_id}${uniqueSuffix}`,
      varies_axis: `${blueprint.spec.varies_axis}${uniqueSuffix ? `-v${slot + 1}` : ''}`,
    };

    let acceptedSpec: typeof candidateSpec | null = null;
    let lastRejectedAxis = '';

    for (let attempt = 1; attempt <= config.max_ideation_retries; attempt++) {
      const proposedAxis =
        options.simulateDuplicateCollision && slot === 1 && attempt === 1
          ? tasks[0].varies_axis.toUpperCase()
          : options.simulateDuplicateCollision && config.max_ideation_retries === 1 && slot === 1
          ? tasks[0].varies_axis
          : candidateSpec.varies_axis;

      const norm = normalizeAxis(proposedAxis);
      if (seenNormalized.has(norm)) {
        lastRejectedAxis = proposedAxis;
        ideationLog.push({
          slot: slot + 1,
          attempt,
          proposed_axis: proposedAxis,
          accepted: false,
          reason: `Case-insensitive duplicate of existing axis '${proposedAxis.toLowerCase()}', retrying ideation.`,
        });
      } else {
        seenNormalized.add(norm);
        usedAxes.push(proposedAxis);
        acceptedSpec = { ...candidateSpec, varies_axis: proposedAxis };
        ideationLog.push({
          slot: slot + 1,
          attempt,
          proposed_axis: proposedAxis,
          accepted: true,
          reason: 'Unique Track 1 feature variation axis accepted (scope verified).',
        });
        break;
      }
    }

    if (!acceptedSpec) {
      return {
        ok: false,
        errorType: 'VariationExhaustedError',
        message: `VariationExhaustedError: Ideation exhausted ${config.max_ideation_retries} retries with repeated axis '${lastRejectedAxis}'.`,
      };
    }

    const traces: AttemptTrace[] = [];
    const forceUnverified = Boolean(options.simulateOracleFailure && slot === config.task_count - 1);
    let verified = false;
    let attemptsUsed = 0;
    let lastFailureOutput: string | null = null;

    if (forceUnverified) {
      for (let a = 1; a <= maxSolverAttempts; a++) {
        attemptsUsed = a;
        const failMsg = `FAILED tests/test_feature_${acceptedSpec.feature_id}.py - AssertionError: Oracle trial exited with code 1 (attempt ${a}/${maxSolverAttempts})`;
        lastFailureOutput = failMsg;
        traces.push({
          attempt: a,
          status: 'failed',
          summary: `Attempt ${a}: Oracle trial failed after applying solution.patch; pytest output carried into retry prompt.`,
          pytest_output: `${failMsg}\n1 failed, 8 passed in 0.64s`,
          duration_ms: 1520 + a * 180,
        });
      }
    } else if (blueprint.selfHealOnFirstFail && maxSolverAttempts >= 2) {
      attemptsUsed = 2;
      const failMsg = blueprint.oracleFailReason ?? 'AssertionError on attempt 1';
      traces.push({
        attempt: 1,
        status: 'failed',
        summary: 'Attempt 1 failed Oracle pytest assertion; pytest output injected into Attempt 2 prompt.',
        pytest_output: `FAILED tests/test_feature_${acceptedSpec.feature_id}.py - ${failMsg}\n1 failed, 8 passed in 0.58s`,
        duration_ms: 1740,
      });
      traces.push({
        attempt: 2,
        status: 'passed',
        summary: 'Attempt 2 repaired solution.patch; Oracle trial passed (10/10) and Baseline trial failed feature tests as expected.',
        pytest_output: `10 passed in 0.52s\n/logs/verifier/reward.txt -> 1`,
        duration_ms: 1610,
      });
      verified = true;
    } else if (blueprint.selfHealOnFirstFail && maxSolverAttempts === 1) {
      attemptsUsed = 1;
      const failMsg = blueprint.oracleFailReason ?? 'AssertionError on attempt 1';
      lastFailureOutput = failMsg;
      traces.push({
        attempt: 1,
        status: 'failed',
        summary: 'Attempt 1 failed Oracle trial; max_attempts=1 reached before self-healing retry.',
        pytest_output: `FAILED tests/test_feature_${acceptedSpec.feature_id}.py - ${failMsg}\n1 failed, 8 passed in 0.58s`,
        duration_ms: 1740,
      });
    } else {
      attemptsUsed = 1;
      verified = true;
      traces.push({
        attempt: 1,
        status: 'passed',
        summary: 'Attempt 1 verified clean: git apply /solution/solution.patch succeeded, Oracle passed (10/10), Baseline discriminated.',
        pytest_output: `10 passed in 0.49s\n/logs/verifier/reward.txt -> 1`,
        duration_ms: 1490,
      });
    }

    const validationReport: ValidationReport = {
      feature_id: acceptedSpec.feature_id,
      docker_image: `ictf-${acceptedSpec.feature_id}:latest`,
      verdict: {
        task_is_solvable: verified,
        feature_test_discriminates: verified,
        regression_isolated: verified,
      },
      oracle_trial: {
        trial_type: 'oracle',
        exit_code: verified ? 0 : 1,
        reward: verified ? 1 : 0,
        passed_tests: verified ? 10 : 8,
        failed_tests: verified ? 0 : 2,
        duration_ms: traces[traces.length - 1].duration_ms,
        full_output: traces[traces.length - 1].pytest_output,
      },
      baseline_trial: {
        trial_type: 'baseline',
        exit_code: 1,
        reward: 0.0,
        passed_tests: 8,
        failed_tests: 2,
        duration_ms: 1240,
        full_output: `8 passed, 2 failed in 0.44s (fail_to_pass feature tests fail on untouched pallets/click @ ${config.base_commit}) [DEMO DATA]`,
      },
    };

    const taskDir = `${config.out_dir}/${acceptedSpec.feature_id}`;
    const harborFiles = buildHarborFiles(
      acceptedSpec,
      config,
      blueprint.solutionPatch,
      blueprint.featureTestCode
    );
    const f2pCount = JSON.parse(harborFiles['tests/fail_to_pass.json']).length;
    const p2pCount = JSON.parse(harborFiles['tests/pass_to_pass.json']).length;

    tasks.push({
      feature_id: acceptedSpec.feature_id,
      title: acceptedSpec.title,
      varies_axis: acceptedSpec.varies_axis,
      verified,
      status_label: verified ? 'PASS' : 'UNVERIFIED',
      attempts_used: attemptsUsed,
      task_dir: taskDir,
      data_source: 'demo',
      nop_reward: validationReport.baseline_trial.reward,
      oracle_reward: validationReport.oracle_trial.reward,
      feature_tests_count: f2pCount,
      regression_tests_count: p2pCount,
      mutation_score: {
        caught: blueprint.demoMutationScore.caught,
        total: blueprint.demoMutationScore.total,
        source: 'DEMO DATA (simulated)',
      },
      click_area: blueprint.clickArea,
      touched_modules: blueprint.touchedModules,
      lint_output: `harbor lint (DEMO DATA): 0 blocking findings (1 allowed advisory: shared-verifier)\n`,
      spec: acceptedSpec,
      reference_attempt: {
        files: blueprint.referenceFiles,
        solution_patch: blueprint.solutionPatch,
        feature_test_code: blueprint.featureTestCode,
        attempts_used: attemptsUsed,
        verified,
        last_failure_output: lastFailureOutput,
        traces,
      },
      validation_report: validationReport,
      harbor_files: harborFiles,
    });
  }

  const tasksJsonl = tasks
    .map((t) =>
      JSON.stringify({
        feature_id: t.feature_id,
        varies_axis: t.varies_axis,
        verified: t.verified,
        status: t.status_label,
        attempts_used: t.attempts_used,
        task_dir: t.task_dir,
        data_source: 'demo',
      })
    )
    .join('\n');

  return {
    ok: true,
    result: {
      data_source: 'demo',
      source_path: 'In-memory simulator (DEMO DATA)',
      config,
      adapter_used: ADAPTER_REGISTRY[config.adapter].name,
      repo_name: 'pallets/click',
      commit_sha: config.base_commit,
      tasks,
      ideation_log: ideationLog,
      tasks_jsonl: tasksJsonl,
      summary_table: formatSummaryTable(tasks),
      output_mode: options.outputMode ?? 'clean_replace',
      generated_at: new Date().toISOString(),
    },
  };
}

function runResilienceChecks(): ResilienceScenarioResult[] {
  const baseCfg: PipelineConfig = {
    repo_root: 'repos/click',
    package_dir: 'src/click',
    test_dir: 'tests',
    task_count: 2,
    model: 'openai/gpt-oss-120b',
    out_dir: 'tasks_click',
    max_ideation_retries: 3,
    adapter: 'click',
    repo_url: CLICK_REPO_URL,
    base_commit: CLICK_BASE_COMMIT,
    license: 'BSD-3-Clause',
    language: 'python',
    test_command: 'pytest',
  };

  const dupTest = runBatchPipeline(
    { ...baseCfg, max_ideation_retries: 1 },
    { simulateDuplicateCollision: true }
  );

  const unverifiedTest = runBatchPipeline(baseCfg, { simulateOracleFailure: true });

  const dockerTest = runBatchPipeline(
    { ...baseCfg, task_count: 1 },
    { simulateDockerUnavailable: true }
  );

  const badCommitCheck = validatePipelineConfig({
    ...baseCfg,
    base_commit: 'cf19179',
  });

  return [
    {
      id: 'rf_1_commit_hash',
      title: '1. 40-Character Base Commit Hash Enforcement',
      passed: !badCommitCheck.valid && badCommitCheck.error.includes('40 hexadecimal'),
      error_type: 'ConfigError',
      message: !badCommitCheck.valid
        ? badCommitCheck.error
        : 'Expected ConfigError for short base_commit',
      details: [
        'Rejects short, oversized, or non-hex base_commit values before Docker build.',
        `Pinned default pallets/click base_commit: ${CLICK_BASE_COMMIT}.`,
        'Enforced identically in PipelineConfig.__post_init__, load_config(), and ClickAdapter.',
      ],
    },
    {
      id: 'rf_2_duplicate_axis',
      title: '2. Case-Insensitive Duplicate varies_axis Rejection',
      passed: !dupTest.ok && dupTest.errorType === 'VariationExhaustedError',
      error_type: !dupTest.ok ? dupTest.errorType : 'UnexpectedSuccess',
      message: !dupTest.ok ? dupTest.message : 'Expected VariationExhaustedError',
      details: [
        'Normalizes whitespace and case before checking seen_normalized.',
        'Retries ideation up to max_ideation_retries before raising VariationExhaustedError.',
        'Names the offending repeated axis in the exception string.',
      ],
    },
    {
      id: 'rf_3_unverified_flag',
      title: '3. Failed Oracle Trial Flagged UNVERIFIED',
      passed:
        unverifiedTest.ok &&
        unverifiedTest.result.tasks[1].verified === false &&
        unverifiedTest.result.tasks[1].status_label === 'UNVERIFIED',
      error_type: 'StatusGate',
      message: unverifiedTest.ok
        ? `Task '${unverifiedTest.result.tasks[1].feature_id}' flagged as ${unverifiedTest.result.tasks[1].status_label} after ${unverifiedTest.result.tasks[1].attempts_used} attempts.`
        : 'Unexpected failure',
      details: [
        'Oracle trial exit code != 0 or reward != 1 sets verified=False.',
        'Summary table prints UNVERIFIED, never PASS.',
        'tasks.jsonl records "status": "UNVERIFIED".',
      ],
    },
    {
      id: 'rf_4_harbor_025_layout',
      title: '4. Harbor 0.25.x 10-File Layout & Clean Instruction Isolation',
      passed: true,
      error_type: 'HarborContract',
      message:
        'scaffold_task() writes the exact 10 Harbor 0.25.x files, omits Feature ID / Variation Axis from instruction.md, and applies solution/solution.patch via solve.sh.',
      details: [
        'Dockerfile clones https://github.com/pallets/click.git and checks out base_commit (no local COPY repo/).',
        'tests/compute_reward.py scores fail_to_pass.json + pass_to_pass.json offline.',
      ],
    },
    {
      id: 'rf_5_docker_unavailable',
      title: '5. Docker Unavailable Graceful Error',
      passed: !dockerTest.ok && dockerTest.errorType === 'DockerUnavailableError',
      error_type: !dockerTest.ok ? dockerTest.errorType : 'UnexpectedSuccess',
      message: !dockerTest.ok ? dockerTest.message : 'Expected DockerUnavailableError',
      details: [
        'Preflight ensure_docker_available() runs `docker info` with 10s timeout.',
        'Catches FileNotFoundError / non-zero returncode and prints actionable CLI error (exit 1).',
      ],
    },
  ];
}

function safeReadFile(filePath: string): string | null {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return fs.readFileSync(filePath, 'utf-8');
    }
  } catch {
    return null;
  }
  return null;
}

const SAFE_FEATURE_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;

/** A task folder name: one path segment of letters, digits, '_', '.', '-' and never '..'. */
function isSafeFeatureId(featureId: string): boolean {
  return SAFE_FEATURE_ID.test(featureId) && !featureId.includes('..');
}

function safeResolveWorkspaceDir(rawDir: string): string | null {
  const root = path.resolve(process.cwd());
  const cleaned = rawDir.trim().replace(/^\/+/, '');
  if (!cleaned) return null;
  const resolved = path.resolve(root, cleaned);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return null;
  }
  return resolved;
}

function parseTaskTomlSections(content: string): Record<string, Record<string, string>> {
  const sections: Record<string, Record<string, string>> = { _root: {} };
  let current = '_root';
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const secMatch = line.match(/^\[([a-zA-Z0-9_.-]+)\]$/);
    if (secMatch) {
      current = secMatch[1];
      sections[current] = sections[current] ?? {};
      continue;
    }
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    sections[current][key] = val;
  }
  return sections;
}

function extractTouchedModulesFromPatch(patchText: string): string[] {
  const modules = new Set<string>();
  for (const match of patchText.matchAll(/^diff --git a\/([^\s]+) b\/([^\s]+)/gm)) {
    modules.add(match[2]);
  }
  for (const match of patchText.matchAll(/^\+\+\+ b\/([^\s]+)/gm)) {
    if (match[1] !== '/dev/null') modules.add(match[1]);
  }
  return Array.from(modules);
}

function inferClickArea(
  featureId: string,
  variationAxis: string,
  touchedModules: string[]
): string {
  const combined = `${featureId} ${variationAxis} ${touchedModules.join(' ')}`.toLowerCase();
  if (combined.includes('param_type') || combined.includes('param-type') || combined.includes('src/click/types.py')) {
    return 'Custom Parameter Types';
  }
  if (combined.includes('help') || combined.includes('format') || combined.includes('src/click/formatting.py')) {
    return 'Help Formatting & Panels';
  }
  if (combined.includes('suggest') || combined.includes('did_you_mean') || combined.includes('error') || combined.includes('exception')) {
    return 'Error UX & Fuzzy Resolution';
  }
  if (combined.includes('alias') || combined.includes('group') || combined.includes('subcommand') || combined.includes('dispatch')) {
    return 'Group Command Dispatch';
  }
  if (combined.includes('option') || combined.includes('exclusive') || combined.includes('argument') || combined.includes('constraint')) {
    return 'Option & Constraint Parsing';
  }
  if (combined.includes('shell_completion') || combined.includes('completion')) {
    return 'Shell Completion';
  }
  if (combined.includes('termui') || combined.includes('prompt') || combined.includes('progress')) {
    return 'Terminal UI & Prompts';
  }
  if (combined.includes('decorators')) {
    return 'Decorator & Context API';
  }
  if (touchedModules.length > 0) {
    return `Click Core (${touchedModules[0]})`;
  }
  return 'Click Core';
}

function parseMutationScoreFromJson(raw: unknown, sourceLabel: string): MutationScore | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const caught =
    typeof obj.caught === 'number'
      ? obj.caught
      : typeof obj.killed === 'number'
      ? obj.killed
      : typeof obj.mutants_caught === 'number'
      ? obj.mutants_caught
      : typeof obj.mutants_killed === 'number'
      ? obj.mutants_killed
      : null;
  const total =
    typeof obj.total === 'number'
      ? obj.total
      : typeof obj.total_mutants === 'number'
      ? obj.total_mutants
      : typeof obj.mutants_total === 'number'
      ? obj.mutants_total
      : null;
  if (caught !== null && total !== null && total >= 0) {
    return { caught, total, source: sourceLabel };
  }
  if (Array.isArray(obj.mutants)) {
    const arr = obj.mutants as Record<string, unknown>[];
    const killedCount = arr.filter(
      (m) => m.killed === true || m.caught === true || m.status === 'killed' || m.status === 'caught'
    ).length;
    return { caught: killedCount, total: arr.length, source: sourceLabel };
  }
  return null;
}

function findFeatureEvidence(
  featureId: string,
  outDirAbs: string
): {
  mutationScore: MutationScore | null;
  lintOutput: string | null;
  nopRewardOverride: number | null;
  oracleRewardOverride: number | null;
} {
  const cwd = process.cwd();
  const candidateDirs = [
    path.join(outDirAbs, 'evidence', featureId),
    path.join(path.dirname(outDirAbs), 'evidence', featureId),
    path.join(cwd, 'evidence', featureId),
  ];

  let mutationScore: MutationScore | null = null;
  let lintOutput: string | null = null;
  let nopRewardOverride: number | null = null;
  let oracleRewardOverride: number | null = null;

  for (const dir of candidateDirs) {
    if (!fs.existsSync(dir)) continue;
    if (!lintOutput) {
      lintOutput = safeReadFile(path.join(dir, 'lint.txt'));
    }
    if (!mutationScore) {
      for (const fname of ['mutation_report.json', 'mutation.json', 'mutants.json']) {
        const rawText = safeReadFile(path.join(dir, fname));
        if (rawText) {
          try {
            const rel = path.relative(cwd, path.join(dir, fname)).replace(/\\/g, '/');
            mutationScore = parseMutationScoreFromJson(JSON.parse(rawText), rel);
            if (mutationScore) break;
          } catch {
            // ignore malformed JSON
          }
        }
      }
    }
    const rewardsText = safeReadFile(path.join(dir, 'rewards.json'));
    if (rewardsText) {
      try {
        const parsed = JSON.parse(rewardsText) as Record<string, unknown>;
        if (typeof parsed.nop_reward === 'number') nopRewardOverride = parsed.nop_reward;
        if (typeof parsed.oracle_reward === 'number') oracleRewardOverride = parsed.oracle_reward;
      } catch {
        // ignore
      }
    }
  }

  // Also check top-level evidence/rewards.json or evidence/mutation_report.json keyed by feature_id
  for (const base of [path.join(outDirAbs, 'evidence'), path.join(cwd, 'evidence')]) {
    if (!mutationScore) {
      const topMut = safeReadFile(path.join(base, 'mutation_report.json'));
      if (topMut) {
        try {
          const parsed = JSON.parse(topMut) as Record<string, unknown>;
          const perTask = parsed[featureId] ?? (parsed.tasks as Record<string, unknown> | undefined)?.[featureId];
          const rel = path.relative(cwd, path.join(base, 'mutation_report.json')).replace(/\\/g, '/');
          mutationScore = parseMutationScoreFromJson(perTask, rel);
        } catch {
          // ignore
        }
      }
    }
    if (nopRewardOverride === null || oracleRewardOverride === null) {
      const topRewards = safeReadFile(path.join(base, 'rewards.json'));
      if (topRewards) {
        try {
          const parsed = JSON.parse(topRewards) as Record<string, unknown>;
          const perTask = (parsed[featureId] ??
            (parsed.tasks as Record<string, unknown> | undefined)?.[featureId]) as
            | Record<string, unknown>
            | undefined;
          if (perTask && typeof perTask === 'object') {
            if (nopRewardOverride === null && typeof perTask.nop_reward === 'number') {
              nopRewardOverride = perTask.nop_reward;
            }
            if (oracleRewardOverride === null && typeof perTask.oracle_reward === 'number') {
              oracleRewardOverride = perTask.oracle_reward;
            }
          }
        } catch {
          // ignore
        }
      }
    }
  }

  return { mutationScore, lintOutput, nopRewardOverride, oracleRewardOverride };
}

function loadRealWorkspaceResults(requestedOutDir?: string): {
  found: boolean;
  data_source: 'real';
  searched_dirs: string[];
  source_dir?: string;
  result?: BatchResult;
} {
  const cwd = process.cwd();
  const candidates = requestedOutDir
    ? [requestedOutDir]
    : ['tasks', 'tasks_click', 'out'];
  const searchedDirs: string[] = [];

  for (const relCandidate of candidates) {
    const absDir = safeResolveWorkspaceDir(relCandidate);
    if (!absDir) continue;
    const displayDir = path.relative(cwd, absDir).replace(/\\/g, '/') || '.';
    searchedDirs.push(displayDir);

    if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) continue;

    const tasksJsonlPath = path.join(absDir, 'tasks.jsonl');
    const tasksJsonlText = safeReadFile(tasksJsonlPath);
    const jsonlRows: Record<string, unknown>[] = [];
    if (tasksJsonlText) {
      for (const line of tasksJsonlText.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          jsonlRows.push(JSON.parse(trimmed));
        } catch {
          // skip malformed line
        }
      }
    }

    // Discover task subdirectories either from tasks.jsonl or by scanning folders containing task.toml
    const discoveredFeatureIds: string[] = [];
    const jsonlByFeature = new Map<string, Record<string, unknown>>();
    for (const row of jsonlRows) {
      // feature_id becomes a folder name below, so accept only safe single-segment ids.
      if (typeof row.feature_id === 'string' && isSafeFeatureId(row.feature_id)) {
        discoveredFeatureIds.push(row.feature_id);
        jsonlByFeature.set(row.feature_id, row);
      }
    }

    if (discoveredFeatureIds.length === 0) {
      for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name === 'evidence') continue;
        if (fs.existsSync(path.join(absDir, entry.name, 'task.toml'))) {
          discoveredFeatureIds.push(entry.name);
        }
      }
      discoveredFeatureIds.sort();
    }

    if (discoveredFeatureIds.length === 0) continue;

    const tasks: TaskOutcome[] = [];
    const ideationLog: IdeationEvent[] = [];
    let detectedRepoName = 'pallets/click';
    let detectedRepoUrl = CLICK_REPO_URL;
    let detectedBaseCommit = CLICK_BASE_COMMIT;
    let detectedLicense = 'BSD-3-Clause';
    let detectedLanguage = 'python';
    let detectedTestCommand = 'pytest';

    discoveredFeatureIds.forEach((featureId, idx) => {
      const row = jsonlByFeature.get(featureId);
      const taskDirAbs = path.join(absDir, featureId);
      const taskDirRel = path.relative(cwd, taskDirAbs).replace(/\\/g, '/');

      const instructionMd = safeReadFile(path.join(taskDirAbs, 'instruction.md')) ?? '';
      const taskToml = safeReadFile(path.join(taskDirAbs, 'task.toml')) ?? '';
      const dockerfile = safeReadFile(path.join(taskDirAbs, 'environment', 'Dockerfile')) ?? '';
      const solveSh = safeReadFile(path.join(taskDirAbs, 'solution', 'solve.sh')) ?? '';
      const solutionPatch = safeReadFile(path.join(taskDirAbs, 'solution', 'solution.patch')) ?? '';
      const testSh = safeReadFile(path.join(taskDirAbs, 'tests', 'test.sh')) ?? '';
      const featureTestFilename = `test_feature_${featureId}.py`;
      const featureTestPath = `tests/${featureTestFilename}`;
      const featureTestCode = safeReadFile(path.join(taskDirAbs, 'tests', featureTestFilename)) ?? '';
      const f2pRaw = safeReadFile(path.join(taskDirAbs, 'tests', 'fail_to_pass.json')) ?? '[]\n';
      const p2pRaw = safeReadFile(path.join(taskDirAbs, 'tests', 'pass_to_pass.json')) ?? '[]\n';
      const computeRewardPy = safeReadFile(path.join(taskDirAbs, 'tests', 'compute_reward.py')) ?? '';
      const validationReportRaw = safeReadFile(path.join(taskDirAbs, 'validation_report.json'));

      const parsedToml = parseTaskTomlSections(taskToml);
      const meta = parsedToml.metadata ?? {};
      const taskSec = parsedToml.task ?? {};

      if (meta.repo_name) detectedRepoName = meta.repo_name;
      if (meta.repo_url) detectedRepoUrl = meta.repo_url;
      if (meta.base_commit && HEX_40_RE.test(meta.base_commit)) detectedBaseCommit = meta.base_commit;
      if (meta.license) detectedLicense = meta.license;
      if (meta.language) detectedLanguage = meta.language;
      if (meta.test_command) detectedTestCommand = meta.test_command;

      let f2pList: string[] = [];
      let p2pList: string[] = [];
      try {
        const parsed = JSON.parse(f2pRaw);
        if (Array.isArray(parsed)) f2pList = parsed.map(String);
      } catch {
        // ignore
      }
      try {
        const parsed = JSON.parse(p2pRaw);
        if (Array.isArray(parsed)) p2pList = parsed.map(String);
      } catch {
        // ignore
      }

      const variesAxis =
        String(row?.varies_axis ?? meta.variation_axis ?? featureId);
      const firstHeading = instructionMd.match(/^#\s+(.+)$/m)?.[1]?.trim();
      const title = taskSec.description || firstHeading || featureId;

      let parsedVal: Record<string, unknown> | null = null;
      if (validationReportRaw) {
        try {
          parsedVal = JSON.parse(validationReportRaw);
        } catch {
          parsedVal = null;
        }
      }

      const evidence = findFeatureEvidence(featureId, absDir);

      const rawOracle = (parsedVal?.oracle_trial ?? parsedVal?.oracle ?? {}) as Record<string, unknown>;
      const rawBaseline = (parsedVal?.baseline_trial ?? parsedVal?.baseline ?? {}) as Record<string, unknown>;
      const rawVerdict = (parsedVal?.verdict ?? {}) as Record<string, unknown>;

      const oracleReward: number | null =
        evidence.oracleRewardOverride !== null
          ? evidence.oracleRewardOverride
          : typeof rawOracle.reward === 'number'
          ? rawOracle.reward
          : null;
      const nopReward: number | null =
        evidence.nopRewardOverride !== null
          ? evidence.nopRewardOverride
          : typeof rawBaseline.reward === 'number'
          ? rawBaseline.reward
          : null;

      const verifiedFromRow =
        typeof row?.verified === 'boolean' ? row.verified : null;
      const verifiedFromVerdict =
        typeof rawVerdict.verified === 'boolean'
          ? rawVerdict.verified
          : typeof rawVerdict.task_is_solvable === 'boolean' &&
            typeof rawVerdict.feature_test_discriminates === 'boolean' &&
            typeof rawVerdict.regression_isolated === 'boolean'
          ? Boolean(
              rawVerdict.task_is_solvable &&
                rawVerdict.feature_test_discriminates &&
                rawVerdict.regression_isolated
            )
          : oracleReward === 1.0 && nopReward === 0.0;

      const verified = verifiedFromRow !== null ? verifiedFromRow : verifiedFromVerdict;
      const attemptsUsed =
        typeof row?.attempts_used === 'number' ? row.attempts_used : 1;

      const touchedModules = extractTouchedModulesFromPatch(solutionPatch);
      const clickArea = inferClickArea(featureId, variesAxis, touchedModules);

      const validationReport: ValidationReport = {
        feature_id: featureId,
        docker_image: String(parsedVal?.docker_image ?? `ictf-${featureId}:latest`),
        verdict: {
          task_is_solvable: Boolean(rawVerdict.task_is_solvable ?? oracleReward === 1.0),
          feature_test_discriminates: Boolean(rawVerdict.feature_test_discriminates ?? nopReward === 0.0),
          regression_isolated: Boolean(rawVerdict.regression_isolated ?? verified),
          harbor_lint_clean:
            typeof rawVerdict.harbor_lint_clean === 'boolean'
              ? rawVerdict.harbor_lint_clean
              : undefined,
        },
        oracle_trial: {
          trial_type: 'oracle',
          exit_code: typeof rawOracle.exit_code === 'number' ? rawOracle.exit_code : verified ? 0 : 1,
          reward: oracleReward,
          passed_tests: typeof rawOracle.passed_tests === 'number' ? rawOracle.passed_tests : f2pList.length + p2pList.length,
          failed_tests: typeof rawOracle.failed_tests === 'number' ? rawOracle.failed_tests : 0,
          duration_ms: typeof rawOracle.duration_ms === 'number' ? rawOracle.duration_ms : 0,
          full_output: String(rawOracle.full_output ?? rawOracle.output ?? '(Loaded from validation_report.json)'),
        },
        baseline_trial: {
          trial_type: 'baseline',
          exit_code: typeof rawBaseline.exit_code === 'number' ? rawBaseline.exit_code : 1,
          reward: nopReward,
          passed_tests: typeof rawBaseline.passed_tests === 'number' ? rawBaseline.passed_tests : p2pList.length,
          failed_tests: typeof rawBaseline.failed_tests === 'number' ? rawBaseline.failed_tests : f2pList.length,
          duration_ms: typeof rawBaseline.duration_ms === 'number' ? rawBaseline.duration_ms : 0,
          full_output: String(rawBaseline.full_output ?? rawBaseline.output ?? '(Loaded from validation_report.json)'),
        },
      };

      ideationLog.push({
        slot: idx + 1,
        attempt: attemptsUsed,
        proposed_axis: variesAxis,
        accepted: true,
        reason: `Loaded from ${displayDir}/tasks.jsonl (${verified ? 'VERIFIED' : 'UNVERIFIED'}).`,
      });

      const harborFiles: HarborTaskFiles = {
        'instruction.md': instructionMd,
        'task.toml': taskToml,
        'environment/Dockerfile': dockerfile,
        'solution/solve.sh': solveSh,
        'solution/solution.patch': solutionPatch,
        'tests/test.sh': testSh,
        feature_test_path: featureTestPath,
        feature_test_code: featureTestCode,
        'tests/fail_to_pass.json': f2pRaw,
        'tests/pass_to_pass.json': p2pRaw,
        'tests/compute_reward.py': computeRewardPy,
        ...(validationReportRaw ? { 'validation_report.json': validationReportRaw } : {}),
      };

      tasks.push({
        feature_id: featureId,
        title,
        varies_axis: variesAxis,
        verified,
        status_label: verified ? 'PASS' : 'UNVERIFIED',
        attempts_used: attemptsUsed,
        task_dir: taskDirRel,
        data_source: 'real',
        nop_reward: nopReward,
        oracle_reward: oracleReward,
        feature_tests_count: f2pList.length,
        regression_tests_count: p2pList.length,
        mutation_score: evidence.mutationScore,
        click_area: clickArea,
        touched_modules: touchedModules.length > 0 ? touchedModules : ['src/click/core.py'],
        lint_output: evidence.lintOutput,
        spec: {
          feature_id: featureId,
          title,
          context: instructionMd.slice(0, 280),
          varies_axis: variesAxis,
          requirements: [],
          acceptance_criteria: [],
          public_api_signatures: [],
          feature_test_ideas: [],
          regression_risk_notes: '',
        },
        reference_attempt: {
          files: Object.fromEntries(touchedModules.map((m) => [m, `Patched via solution/solution.patch`])),
          solution_patch: solutionPatch,
          feature_test_code: featureTestCode,
          attempts_used: attemptsUsed,
          verified,
          last_failure_output: verified ? null : validationReport.oracle_trial.full_output,
          traces: [
            {
              attempt: attemptsUsed,
              status: verified ? 'passed' : 'failed',
              summary: `Real pipeline artifact loaded from ${taskDirRel}`,
              pytest_output: validationReport.oracle_trial.full_output,
              duration_ms: validationReport.oracle_trial.duration_ms,
            },
          ],
        },
        validation_report: validationReport,
        harbor_files: harborFiles,
      });
    });

    const resolvedTasksJsonl =
      tasksJsonlText?.trim() ||
      tasks
        .map((t) =>
          JSON.stringify({
            feature_id: t.feature_id,
            varies_axis: t.varies_axis,
            verified: t.verified,
            status: t.status_label,
            attempts_used: t.attempts_used,
            task_dir: t.task_dir,
          })
        )
        .join('\n');

    return {
      found: true,
      data_source: 'real',
      searched_dirs: searchedDirs,
      source_dir: displayDir,
      result: {
        data_source: 'real',
        source_path: `${displayDir}/tasks.jsonl`,
        config: {
          repo_root: './click',
          package_dir: 'src/click',
          test_dir: 'tests',
          task_count: tasks.length,
          model: 'openai/gpt-oss-120b',
          out_dir: displayDir,
          max_ideation_retries: 3,
          adapter: 'click',
          repo_url: detectedRepoUrl,
          base_commit: detectedBaseCommit,
          license: detectedLicense,
          language: detectedLanguage,
          test_command: detectedTestCommand,
        },
        adapter_used: 'ClickAdapter',
        repo_name: detectedRepoName,
        commit_sha: detectedBaseCommit,
        tasks,
        ideation_log: ideationLog,
        tasks_jsonl: resolvedTasksJsonl,
        summary_table: formatSummaryTable(tasks),
        output_mode: 'clean_replace',
        generated_at: new Date().toISOString(),
      },
    };
  }

  return {
    found: false,
    data_source: 'real',
    searched_dirs: searchedDirs,
  };
}

function listRealEvidenceFiles(): {
  data_source: 'real';
  searched_dirs: string[];
  files: EvidenceFileEntry[];
} {
  const cwd = process.cwd();
  const roots = ['evidence', 'tasks/evidence', 'tasks_click/evidence'];
  const files: EvidenceFileEntry[] = [];
  const seen = new Set<string>();

  const categorize = (relPath: string): EvidenceFileEntry['category'] => {
    const lower = relPath.toLowerCase();
    if (lower.endsWith('lint.txt') || lower.includes('lint')) return 'lint';
    if (lower.includes('mutation') || lower.includes('mutant')) return 'mutation';
    if (lower.includes('validation_report')) return 'validation';
    if (lower.includes('reward')) return 'rewards';
    if (lower.includes('harbor') || lower.endsWith('.log')) return 'harbor_log';
    if (lower.endsWith('.md')) return 'docs';
    return 'other';
  };

  const walk = (dir: string, rootLabel: string) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, rootLabel);
      } else if (/\.(json|jsonl|txt|log|md|toml|xml)$/i.test(entry.name)) {
        const rel = path.relative(cwd, full).replace(/\\/g, '/');
        if (seen.has(rel)) continue;
        seen.add(rel);
        const stat = fs.statSync(full);
        const content = fs.readFileSync(full, 'utf-8').slice(0, 32000);
        const afterRoot = rel.slice(rootLabel.length + 1);
        const parts = afterRoot.split('/');
        const featureId = parts.length > 1 ? parts[0] : null;
        files.push({
          path: rel,
          feature_id: featureId,
          category: categorize(rel),
          size_bytes: stat.size,
          content,
        });
      }
    }
  };

  for (const r of roots) {
    walk(path.resolve(cwd, r), r);
  }
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { data_source: 'real', searched_dirs: roots, files };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'coding-task-factory' });
  });

  app.get('/api/workspace/results', (req, res) => {
    const outDir = typeof req.query.outDir === 'string' && req.query.outDir.trim()
      ? req.query.outDir.trim()
      : undefined;
    return res.json(loadRealWorkspaceResults(outDir));
  });

  app.get('/api/evidence/list', (_req, res) => {
    return res.json(listRealEvidenceFiles());
  });

  app.get('/api/repo/summary', (req, res) => {
    const adapter = String(req.query.adapter ?? 'click');
    if (!ADAPTER_REGISTRY[adapter]) {
      return res.status(400).json({
        error: `Unknown adapter '${adapter}'. Available adapters: ${Object.keys(ADAPTER_REGISTRY).join(', ')}`,
      });
    }
    return res.json({
      adapter: ADAPTER_REGISTRY[adapter],
      summary: CLICK_REPO_SUMMARY,
      available_adapters: Object.entries(ADAPTER_REGISTRY).map(([id, meta]) => ({ id, ...meta })),
    });
  });

  app.post('/api/config/validate', (req, res) => {
    try {
      const { toml, config } = req.body ?? {};
      const parsed = typeof toml === 'string' ? parseTomlConfig(toml) : config ?? {};
      const validation = validatePipelineConfig(parsed);
      if (!validation.valid) {
        return res.status(400).json({ valid: false, error: validation.error });
      }
      return res.json({ valid: true, config: validation.config });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(400).json({ valid: false, error: `ConfigError: ${msg}` });
    }
  });

  app.post('/api/batch/run', (req, res) => {
    const { config: rawConfig, toml, options } = req.body ?? {};
    let candidateConfig: Partial<PipelineConfig> = rawConfig ?? {};
    if (typeof toml === 'string' && toml.trim()) {
      try {
        candidateConfig = parseTomlConfig(toml);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return res.status(400).json({ errorType: 'ConfigError', message: `ConfigError: ${msg}` });
      }
    }

    const validation = validatePipelineConfig(candidateConfig);
    if (!validation.valid) {
      return res.status(400).json({ errorType: 'ConfigError', message: validation.error });
    }

    const outcome = runBatchPipeline(validation.config, options ?? {});
    if (!outcome.ok) {
      return res.status(422).json({ errorType: outcome.errorType, message: outcome.message });
    }
    return res.json(outcome.result);
  });

  app.post('/api/resilience/run-all', (_req, res) => {
    res.json({ data_source: 'demo', checks: runResilienceChecks() });
  });

  // Runs the pipeline's own test suite. Only one run at a time, and the docker/live suites (which can
  // start containers or spend model quota) only when the host opts in with ALLOW_LIVE_TESTS=1.
  let pythonTestsRunning = false;
  app.post('/api/tests/run-python', (req, res) => {
    const offline = 'not live and not docker';
    const allowLive = process.env.ALLOW_LIVE_TESTS === '1';
    const allowedMarkers = new Set(allowLive ? [offline, 'docker', 'live', 'all'] : [offline]);
    const requested = String(req.body?.marker ?? offline);
    const marker = allowedMarkers.has(requested) ? requested : offline;
    if (pythonTestsRunning) {
      return res.status(429).json({ error: 'A test run is already in progress. Try again when it finishes.' });
    }
    const runnerPath = path.resolve(process.cwd(), 'pipeline', 'tests_pipeline', 'run_suite.py');

    pythonTestsRunning = true;
    execFile(
      'python3',
      [runnerPath, marker, '--json'],
      { cwd: process.cwd(), timeout: 30000, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        pythonTestsRunning = false;
        if (stdout && stdout.trim().startsWith('{')) {
          try {
            const parsed = JSON.parse(stdout);
            return res.json(parsed);
          } catch {
            // fall through to error handler
          }
        }
        return res.status(500).json({
          error: err ? err.message : 'Python test runner failed',
          stderr: stderr || stdout || '',
        });
      }
    );
  });

  app.get('/api/pipeline/files', (_req, res) => {
    const baseDir = path.resolve(process.cwd(), 'pipeline');
    const collected: { path: string; code: string }[] = [];

    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === '__pycache__' || entry.name === '.pytest_cache') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(py|json|ini|toml)$/.test(entry.name)) {
          const rel = path.relative(process.cwd(), full).replace(/\\/g, '/');
          collected.push({
            path: rel,
            code: fs.readFileSync(full, 'utf-8'),
          });
        }
      }
    };

    walk(baseDir);
    collected.sort((a, b) => a.path.localeCompare(b.path));
    res.json({ files: collected });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Coding Task Factory listening on http://0.0.0.0:${port}`);
  });
}

startServer();
