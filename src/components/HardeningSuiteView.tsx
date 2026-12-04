import React, { useEffect, useState } from 'react';
import { FileText, Play, RefreshCw } from 'lucide-react';
import type {
  EvidenceFileEntry,
  PythonTestSuiteRun,
  ResilienceScenarioResult,
  WorkspaceEvidenceResponse,
} from '../types/factory';

interface HardeningSuiteViewProps {
  onOpenModule: (path: string) => void;
}

const TEST_MATRIX = [
  {
    module: 'pipeline/tests_pipeline/test_groq_client.py',
    covers: 'pipeline/groq_client.py',
    suite: 'Suite 1',
    tests: [
      'test_call_chat_happy_path_returns_content',
      'test_call_chat_sends_user_agent_header',
      'test_call_chat_retries_on_http_5xx_then_succeeds',
      'test_call_chat_gives_up_after_max_retries_on_persistent_5xx',
      'test_call_chat_raises_groq_error_on_non_json_when_json_required',
      'test_call_chat_does_not_retry_on_4xx_auth_error',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_task_ideator.py',
    covers: 'pipeline/task_ideator.py',
    suite: 'Suite 2',
    tests: [
      'test_propose_task_returns_parsed_spec_dict',
      'test_propose_task_includes_used_axes_and_scope_rules_in_prompt',
      'test_propose_task_propagates_groq_error',
      'test_validate_task_scope_rejects_bug_fixes',
      'test_validate_task_scope_rejects_security_exploits',
      'test_validate_task_scope_rejects_network_or_credentials',
      'test_validate_task_scope_rejects_already_covered_upstream_click_feature',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_reference_solver.py',
    covers: 'pipeline/reference_solver.py',
    suite: 'Suite 3',
    tests: [
      'test_build_solver_prompt_includes_previous_failure_on_retry',
      'test_generate_reference_stops_after_first_success',
      'test_generate_reference_gives_up_after_max_attempts',
      'test_generate_reference_feeds_prior_failure_into_next_prompt',
      'test_generate_reference_live_groq_and_docker (@live)',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_batch.py',
    covers: 'pipeline/batch.py',
    suite: 'Suite 4',
    tests: [
      'test_run_batch_retries_ideation_on_duplicate_axis',
      'test_run_batch_raises_variation_exhausted_after_max_retries',
      'test_run_batch_axis_comparison_is_case_and_whitespace_insensitive',
      'test_run_batch_marks_outcome_verified_false_when_solver_gives_up',
      'test_run_batch_result_task_count_matches_config',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_cli.py',
    covers: 'pipeline/cli.py',
    suite: 'Suite 5',
    tests: [
      'test_cli_generate_requires_config_or_repo_flag',
      'test_cli_generate_accepts_repo_and_count_flags',
      'test_cli_generate_writes_tasks_jsonl_with_one_line_per_task',
      'test_cli_generate_prints_summary_table_with_feature_id_and_verified_status',
      'test_cli_exits_nonzero_and_names_docker_when_docker_unavailable',
      'test_cli_generate_is_idempotent_on_rerun_into_same_out_dir',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_adapters.py',
    covers: 'pipeline/adapters/click_adapter.py',
    suite: 'Suite 6',
    tests: [
      'test_default_adapter_is_click',
      'test_registry_resolves_click',
      'test_click_adapter_rejects_invalid_base_commit',
      'test_click_adapter_raises_config_error_on_wrong_head',
      'test_click_adapter_raises_config_error_when_not_a_git_repo',
      'test_click_adapter_summarize_builds_ast_tests_and_covered_areas',
      'test_registry_retains_shelfkeeper_demo_as_offline_fixture',
      'test_innodata_real_spike_is_not_registered',
      'test_unknown_adapter_name_raises_clear_error',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_ictf_config.py',
    covers: 'pipeline/ictf_config.py',
    suite: 'Config',
    tests: [
      'test_pipeline_config_defaults_match_track1_click_rules',
      'test_load_config_reads_all_fields',
      'test_load_config_defaults_task_count_to_five',
      'test_load_config_missing_repo_root_raises_config_error',
      'test_base_commit_validation_rejects_short_or_non_hex_hashes',
      'test_load_config_rejects_invalid_base_commit_in_toml',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_scaffolder.py',
    covers: 'pipeline/scaffolder.py',
    suite: 'Harbor 0.25',
    tests: [
      'test_scaffold_task_emits_exact_harbor_025_layout',
      'test_scaffolder_does_not_ast_parse_pass_to_pass_or_fail_to_pass',
      'test_solution_patch_applies_cleanly_with_git_apply',
      'test_compute_reward_with_skipped_and_xfailed_tests_still_returns_one',
      'test_compute_reward_partial_score_two_of_four_returns_half_and_exits_zero',
      'test_compute_reward_regression_failure_returns_zero_and_exits_zero',
      'test_compute_reward_requires_exact_classname_and_name_match',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_validator.py',
    covers: 'pipeline/validator.py',
    suite: 'Validator',
    tests: [
      'test_parse_reward_handles_floats_and_invalid_nulls',
      'test_parse_junit_xml_uses_exact_keys_and_neutral_skips',
      'test_compute_verdict_enforces_oracle_1_baseline_0_and_all_p2p_baseline_pass',
      'test_run_harbor_lint_saves_evidence_and_allows_only_shared_verifier',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_validator_integration.py',
    covers: 'pipeline/validator.py',
    suite: 'Suite 7 (@docker)',
    tests: [
      'test_validator_oracle_trial_passes_on_all_three_shipped_tasks',
      'test_validator_baseline_trial_fails_feature_but_passes_regression_on_all_three',
      'test_docker_cp_overlay_does_not_nest_directories',
    ],
  },
  {
    module: 'pipeline/tests_pipeline/test_full_pipeline_live.py',
    covers: 'End-to-End Smoke',
    suite: 'Suite 8 (@live)',
    tests: ['test_generate_three_tasks_end_to_end_against_sample_repo'],
  },
];

type MarkerTab = 'not live and not docker' | 'docker' | 'live';

export const HardeningSuiteView: React.FC<HardeningSuiteViewProps> = ({ onOpenModule }) => {
  const [markerFilter, setMarkerFilter] = useState<MarkerTab>('not live and not docker');
  const [pySuite, setPySuite] = useState<PythonTestSuiteRun | null>(null);
  const [runningPython, setRunningPython] = useState(false);
  const [pythonError, setPythonError] = useState<string | null>(null);

  const [evidenceData, setEvidenceData] = useState<WorkspaceEvidenceResponse | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceFileEntry | null>(null);
  const [loadingEvidence, setLoadingEvidence] = useState(false);

  const [checks, setChecks] = useState<ResilienceScenarioResult[] | null>(null);
  const [runningChecks, setRunningChecks] = useState(false);
  const [checksError, setChecksError] = useState<string | null>(null);

  const loadEvidenceFiles = async () => {
    setLoadingEvidence(true);
    try {
      const res = await fetch('/api/evidence/list');
      const data: WorkspaceEvidenceResponse = await res.json();
      setEvidenceData(data);
      if (data.files?.length > 0) {
        setSelectedEvidence((prev) =>
          prev ? data.files.find((f) => f.path === prev.path) ?? data.files[0] : data.files[0]
        );
      } else {
        setSelectedEvidence(null);
      }
    } catch {
      // ignore fetch error
    } finally {
      setLoadingEvidence(false);
    }
  };

  const runPythonSuite = async (marker: MarkerTab = markerFilter) => {
    setRunningPython(true);
    setPythonError(null);
    try {
      const res = await fetch('/api/tests/run-python', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ marker }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Python test execution failed');
      }
      setPySuite(data);
    } catch (err) {
      setPythonError(err instanceof Error ? err.message : 'Failed to run Python E2E test suite');
    } finally {
      setRunningPython(false);
    }
  };

  const runChecks = async () => {
    setRunningChecks(true);
    setChecksError(null);
    try {
      const res = await fetch('/api/resilience/run-all', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Resilience suite failed');
      }
      setChecks(data.checks);
    } catch (err) {
      setChecksError(err instanceof Error ? err.message : 'Failed to execute resilience checks');
    } finally {
      setRunningChecks(false);
    }
  };

  useEffect(() => {
    void runPythonSuite('not live and not docker');
    void loadEvidenceFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      {/* Real Pipeline Evidence Explorer (evidence/*) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900">
                Pipeline Evidence Artifacts (evidence/*)
              </h2>
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold tracking-wide text-emerald-800 bg-emerald-50 border border-emerald-300 rounded">
                REAL DISK DATA
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Reads real Harbor lint logs, reward tables, and mutation reports directly from <span className="font-mono text-slate-700">evidence/</span> and <span className="font-mono text-slate-700">tasks/evidence/</span>.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingEvidence}
            onClick={loadEvidenceFiles}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingEvidence ? 'animate-spin' : ''}`} />
            <span>Refresh Disk Evidence</span>
          </button>
        </div>

        {!evidenceData || evidenceData.files.length === 0 ? (
          <div className="py-6 text-sm text-slate-600">
            No files found under <span className="font-mono">evidence/</span> or <span className="font-mono">tasks/evidence/</span> yet. Run the pipeline and Harbor validation to populate real <span className="font-mono">lint.txt</span>, <span className="font-mono">rewards.json</span>, and <span className="font-mono">mutation_report.json</span> artifacts.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-4 border border-slate-200 rounded-lg overflow-hidden">
            <div className="border-b md:border-b-0 md:border-r border-slate-200 p-2.5 space-y-1 bg-slate-50/70 max-h-[300px] overflow-y-auto">
              {evidenceData.files.map((file) => {
                const active = selectedEvidence?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedEvidence(file)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-mono text-left transition-colors ${
                      active
                        ? 'bg-slate-900 text-white font-medium'
                        : 'text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{file.path}</span>
                    </span>
                    <span className="text-[10px] opacity-70 uppercase shrink-0">
                      {file.category}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="md:col-span-3 bg-slate-900 overflow-x-auto max-h-[300px] overflow-y-auto">
              <pre className="p-4 text-xs font-mono text-slate-100 leading-relaxed whitespace-pre-wrap">
                {selectedEvidence?.content ?? ''}
              </pre>
            </div>
          </div>
        )}
      </section>

      {/* Live Python 3.11 E2E Test Suite Runner */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900">
                Python E2E Test Automation (Suites 1–8)
              </h2>
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold tracking-wide text-emerald-800 bg-emerald-50 border border-emerald-300 rounded">
                LIVE PYTHON EXECUTION
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Executes <span className="font-mono text-slate-700">pipeline/tests_pipeline/run_suite.py</span> directly against real Python modules &amp; recorded Groq fixtures.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'not live and not docker', label: 'Offline (Suites 1–6)' },
                  { id: 'docker', label: 'Docker (Suite 7)' },
                  { id: 'live', label: 'Live (Suites 3 & 8)' },
                ] as { id: MarkerTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMarkerFilter(tab.id);
                    void runPythonSuite(tab.id);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    markerFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={runningPython}
              onClick={() => runPythonSuite(markerFilter)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningPython ? 'Executing...' : 'Run Python Tests'}</span>
            </button>
          </div>
        </div>

        {pythonError && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {pythonError}
          </div>
        )}

        {pySuite && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {pySuite.summary.passed} PASSED
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    pySuite.summary.failed > 0 ? 'text-red-700' : 'text-slate-600'
                  }`}
                >
                  {pySuite.summary.failed} FAILED
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono text-amber-700 tabular-nums">
                  {pySuite.summary.skipped} SKIPPED
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {pySuite.summary.duration_ms} ms
                </span>
              </div>

              <div className="flex items-center gap-3 font-mono text-slate-500">
                <span>docker={String(pySuite.has_docker)}</span>
                <span aria-hidden="true">·</span>
                <span>groq_key={String(pySuite.has_groq_key)}</span>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2 pr-4">File</th>
                    <th className="py-2 pr-4">Test Behavior</th>
                    <th className="py-2 pr-4">Result</th>
                    <th className="py-2 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {pySuite.tests.map((tc) => (
                    <tr key={`${tc.file}::${tc.name}`} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-4 font-mono text-slate-500 whitespace-nowrap">
                        {tc.file}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-slate-900">
                        <div>{tc.name}</div>
                        {tc.detail && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{tc.detail}</div>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-semibold whitespace-nowrap">
                        <span
                          className={
                            tc.status === 'PASSED'
                              ? 'text-emerald-700'
                              : tc.status === 'FAILED'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }
                        >
                          {tc.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {tc.duration_ms} ms
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Simulated Review Focus Verification Suite (Explicitly labeled DEMO DATA) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900">
                Simulated Contract Invariant Checks
              </h2>
              <span className="px-2 py-0.5 text-[11px] font-mono font-bold tracking-wide text-amber-800 bg-amber-50 border border-amber-300 rounded">
                DEMO DATA
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Exercises the 5 hardening invariants against the in-memory TypeScript simulator (use the Python E2E suite above for real module execution).
            </p>
          </div>
          <button
            type="button"
            disabled={runningChecks}
            onClick={runChecks}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{runningChecks ? 'Verifying...' : 'Run Simulated Checks'}</span>
          </button>
        </div>

        {checksError && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {checksError}
          </div>
        )}

        {!checks ? (
          <div className="py-6 text-center text-sm text-slate-500">
            Click &quot;Run Simulated Checks&quot; to preview the 5 simulated hardening checks (DEMO DATA).
          </div>
        ) : (
          <div className="mt-5 divide-y divide-slate-100">
            {checks.map((check) => (
              <div key={check.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-medium text-sm text-slate-900">{check.title}</div>
                  <div className="flex items-center gap-3 text-xs font-mono">
                    <span className="text-amber-800">DEMO DATA</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{check.error_type}</span>
                    <span
                      className={`font-semibold ${
                        check.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {check.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                </div>
                <div className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-800">
                  {check.message}
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                  {check.details.map((d) => (
                    <li key={d}>· {d}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* tests_pipeline/ 1:1 Coverage Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-base font-semibold text-slate-900">
          1:1 Pipeline Test Matrix (tests_pipeline/)
        </h3>
        <p className="text-xs text-slate-500 mt-0.5 pb-4 border-b border-slate-100">
          Every module in <span className="font-mono">pipeline/</span> maps 1:1 to a test file under <span className="font-mono">pipeline/tests_pipeline/</span>, with recorded Groq fixtures in <span className="font-mono">fixtures/groq/</span>.
        </p>

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Suite</th>
                <th className="py-2.5 pr-4">Test File</th>
                <th className="py-2.5 pr-4">Target Module</th>
                <th className="py-2.5 pr-4">Verified Test Cases</th>
                <th className="py-2.5 text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {TEST_MATRIX.map((row) => (
                <tr key={row.module} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">{row.suite}</td>
                  <td className="py-3 pr-4 font-mono text-slate-900 font-medium">{row.module}</td>
                  <td className="py-3 pr-4 font-mono text-slate-600">{row.covers}</td>
                  <td className="py-3 pr-4 font-mono text-slate-600">{row.tests.join(', ')}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenModule(row.module)}
                      className="text-blue-600 hover:text-blue-800 hover:underline font-medium whitespace-nowrap"
                    >
                      View test
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
