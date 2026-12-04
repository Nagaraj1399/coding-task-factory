import React, { useState } from 'react';
import { Download, FolderOpen, Play, RotateCcw, Terminal } from 'lucide-react';
import type { BatchResult, PipelineConfig, TaskOutcome } from '../types/factory';
import { PipelineFlowDiagram } from './PipelineFlowDiagram';

interface BatchGeneratorViewProps {
  config: PipelineConfig;
  onChangeConfig: (next: PipelineConfig) => void;
  batchResult: BatchResult | null;
  searchedDirs: string[];
  loading: boolean;
  errorMsg: string | null;
  onReloadRealResults: (outDir?: string) => void;
  onRunDemoSimulation: (options: {
    maxSolverAttempts: number;
    simulateDuplicateCollision: boolean;
    simulateOracleFailure: boolean;
    simulateDockerUnavailable: boolean;
  }) => void;
  onInspectTask: (task: TaskOutcome) => void;
}

function serializeToml(cfg: PipelineConfig): string {
  return [
    `repo_root = "${cfg.repo_root}"`,
    `package_dir = "${cfg.package_dir}"`,
    `test_dir = "${cfg.test_dir}"`,
    `task_count = ${cfg.task_count}`,
    `model = "${cfg.model}"`,
    `out_dir = "${cfg.out_dir}"`,
    `max_ideation_retries = ${cfg.max_ideation_retries}`,
    `adapter = "${cfg.adapter}"`,
    `repo_url = "${cfg.repo_url}"`,
    `base_commit = "${cfg.base_commit}"`,
    `license = "${cfg.license}"`,
    `language = "${cfg.language}"`,
    `test_command = "${cfg.test_command}"`,
  ].join('\n');
}

function formatReward(val: number | null): string {
  if (val === null || Number.isNaN(val)) return 'null';
  return val.toFixed(1);
}

export const BatchGeneratorView: React.FC<BatchGeneratorViewProps> = ({
  config,
  onChangeConfig,
  batchResult,
  searchedDirs,
  loading,
  errorMsg,
  onReloadRealResults,
  onRunDemoSimulation,
  onInspectTask,
}) => {
  const [configMode, setConfigMode] = useState<'form' | 'toml'>('form');
  const [tomlDraft, setTomlDraft] = useState<string>(() => serializeToml(config));
  const [tomlValidation, setTomlValidation] = useState<string | null>(null);
  const [maxSolverAttempts, setMaxSolverAttempts] = useState<number>(3);
  const [simulateDuplicateCollision, setSimulateDuplicateCollision] = useState<boolean>(true);
  const [simulateOracleFailure, setSimulateOracleFailure] = useState<boolean>(false);
  const [simulateDockerUnavailable, setSimulateDockerUnavailable] = useState<boolean>(false);

  const syncTomlFromConfig = (cfg: PipelineConfig) => {
    setTomlDraft(serializeToml(cfg));
  };

  const handleValidateToml = async () => {
    setTomlValidation(null);
    try {
      const res = await fetch('/api/config/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toml: tomlDraft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTomlValidation(data.error || 'ConfigError: Invalid configuration.');
        return;
      }
      onChangeConfig(data.config);
      setTomlValidation('Valid PipelineConfig loaded from TOML.');
    } catch {
      setTomlValidation('Failed to validate TOML against server.');
    }
  };

  const handleDownloadJsonl = () => {
    if (!batchResult) return;
    const blob = new Blob([batchResult.tasks_jsonl + '\n'], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tasks.jsonl';
    a.click();
    URL.revokeObjectURL(url);
  };

  const cliCommandPreview = `python pipeline/cli.py generate --adapter ${config.adapter} --repo ${config.repo_root} --count ${config.task_count} --out ${config.out_dir}`;
  const isDemo = batchResult?.data_source === 'demo';

  return (
    <div className="space-y-6">
      {/* Exportable SVG Pipeline Flow Diagram (matches docs/TECHNICAL.md) */}
      <PipelineFlowDiagram />

      {/* Configuration & Execution Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Pipeline Configuration &amp; Batch Loader
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Target <span className="font-mono text-slate-800">pallets/click</span> · <span className="font-mono text-slate-800 break-all">{config.base_commit}</span> · Harbor 0.25 (<span className="font-mono">schema_version = &quot;1.4&quot;</span>)
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
            <button
              type="button"
              onClick={() => {
                syncTomlFromConfig(config);
                setConfigMode('form');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                configMode === 'form'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Flag Builder
            </button>
            <button
              type="button"
              onClick={() => {
                syncTomlFromConfig(config);
                setConfigMode('toml');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                configMode === 'toml'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              TOML Config
            </button>
          </div>
        </div>

        {configMode === 'form' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pt-5">
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">adapter</span>
              <select
                value={config.adapter}
                onChange={(e) => {
                  const nextAdapter = e.target.value;
                  onChangeConfig({
                    ...config,
                    adapter: nextAdapter,
                    package_dir: nextAdapter === 'click' ? 'src/click' : 'shelfkeeper',
                    repo_root: nextAdapter === 'click' ? './click' : 'sample_repo',
                  });
                }}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="click">click (pallets/click — Track 1 default)</option>
                <option value="shelfkeeper_demo">shelfkeeper_demo (offline test fixture)</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">repo_root</span>
              <input
                type="text"
                value={config.repo_root}
                onChange={(e) => onChangeConfig({ ...config, repo_root: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">repo_url</span>
              <input
                type="text"
                value={config.repo_url}
                onChange={(e) => onChangeConfig({ ...config, repo_url: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">task_count</span>
              <input
                type="number"
                min={1}
                max={10}
                value={config.task_count}
                onChange={(e) =>
                  onChangeConfig({ ...config, task_count: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block xl:col-span-2">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                base_commit (40-char hex)
              </span>
              <input
                type="text"
                value={config.base_commit}
                onChange={(e) => onChangeConfig({ ...config, base_commit: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">out_dir</span>
              <input
                type="text"
                value={config.out_dir}
                onChange={(e) => onChangeConfig({ ...config, out_dir: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">model</span>
              <input
                type="text"
                value={config.model}
                onChange={(e) => onChangeConfig({ ...config, model: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">license</span>
              <input
                type="text"
                value={config.license}
                onChange={(e) => onChangeConfig({ ...config, license: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">test_command</span>
              <input
                type="text"
                value={config.test_command}
                onChange={(e) => onChangeConfig({ ...config, test_command: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">solver max_attempts</span>
              <input
                type="number"
                min={1}
                max={5}
                value={maxSolverAttempts}
                onChange={(e) => setMaxSolverAttempts(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <div className="flex flex-col justify-end gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => onReloadRealResults(config.out_dir)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Load Real Disk Output</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  onRunDemoSimulation({
                    maxSolverAttempts,
                    simulateDuplicateCollision,
                    simulateOracleFailure,
                    simulateDockerUnavailable,
                  })
                }
                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 shrink-0" />
                <span>{loading ? 'Running...' : 'Simulate (DEMO DATA)'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-5 space-y-3">
            <textarea
              rows={13}
              value={tomlDraft}
              onChange={(e) => setTomlDraft(e.target.value)}
              spellCheck={false}
              className="w-full p-3.5 text-xs font-mono bg-slate-900 text-slate-100 rounded-lg border border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                {tomlValidation ? (
                  <span
                    className={
                      tomlValidation.startsWith('ConfigError') || tomlValidation.startsWith('Failed')
                        ? 'text-red-600 font-medium'
                        : 'text-emerald-700 font-medium'
                    }
                  >
                    {tomlValidation}
                  </span>
                ) : (
                  <span className="text-slate-500">
                    Matches <span className="font-mono">ictf_config.load_config(path)</span> schema with 40-char commit check.
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleValidateToml}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Validate TOML
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    onRunDemoSimulation({
                      maxSolverAttempts,
                      simulateDuplicateCollision,
                      simulateOracleFailure,
                      simulateDockerUnavailable,
                    })
                  }
                  className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 shrink-0" />
                  <span>{loading ? 'Running...' : 'Simulate (DEMO DATA)'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Simulation toggles for hardening behaviors */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
            <span className="font-mono text-[11px] font-semibold text-amber-800">
              DEMO SIMULATOR FLAGS:
            </span>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateDuplicateCollision}
                onChange={(e) => setSimulateDuplicateCollision(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Inject duplicate axis collision</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateOracleFailure}
                onChange={(e) => setSimulateOracleFailure(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Force final task Oracle failure</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateDockerUnavailable}
                onChange={(e) => setSimulateDockerUnavailable(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Simulate Docker daemon down</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              setSimulateDuplicateCollision(true);
              setSimulateOracleFailure(false);
              setSimulateDockerUnavailable(false);
              setMaxSolverAttempts(3);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset flags</span>
          </button>
        </div>

        {/* One-command CLI Invocation Preview */}
        <div className="mt-4 flex items-center gap-2.5 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-700 overflow-x-auto">
          <Terminal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <code className="whitespace-nowrap">{cliCommandPreview}</code>
        </div>
      </section>

      {errorMsg && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 text-sm text-red-900"
        >
          <div className="font-semibold">Pipeline Halted cleanly</div>
          <div className="font-mono text-xs mt-1 text-red-800">{errorMsg}</div>
        </div>
      )}

      {/* Honest Empty State when no real JSON artifacts exist on disk */}
      {!batchResult && !errorMsg && (
        <section className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900">
              No Real Pipeline Output Found on Disk Yet
            </h3>
            <span className="font-mono text-xs text-slate-500">
              Searched: {searchedDirs.length ? searchedDirs.join(', ') : 'tasks, tasks_click, out'}
            </span>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            This dashboard reads real results directly from <span className="font-mono text-slate-800">tasks/tasks.jsonl</span>, per-task <span className="font-mono text-slate-800">validation_report.json</span>, and <span className="font-mono text-slate-800">evidence/*</span>. It does not fabricate real results. Run the CLI against a local clone of <span className="font-mono text-slate-800">pallets/click</span> at <span className="font-mono text-slate-800">{config.base_commit}</span>, then click <strong>Load Real Disk Output</strong> — or click <strong>Load DEMO DATA</strong> to explore the workbench with clearly labeled simulated Track 1 blueprints.
          </p>
          <div className="p-3.5 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto">
            <code>{cliCommandPreview}</code>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={() => onReloadRealResults(config.out_dir)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Reload Real Disk Output</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                onRunDemoSimulation({
                  maxSolverAttempts,
                  simulateDuplicateCollision,
                  simulateOracleFailure,
                  simulateDockerUnavailable,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Load DEMO DATA</span>
            </button>
          </div>
        </section>
      )}

      {/* Summary Table & Ideation Guard Log */}
      {batchResult && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-base font-semibold text-slate-900">
                    Batch Summary Table
                  </h3>
                  {isDemo ? (
                    <span className="px-2 py-0.5 text-[11px] font-mono font-bold tracking-wide text-amber-800 bg-amber-50 border border-amber-300 rounded">
                      DEMO DATA
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 text-[11px] font-mono font-semibold tracking-wide text-emerald-800 bg-emerald-50 border border-emerald-300 rounded">
                      REAL DISK DATA
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1">
                  <span className="font-mono text-slate-800">{batchResult.repo_name || 'pallets/click'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-700 break-all">{batchResult.commit_sha}</span>
                  <span aria-hidden="true">·</span>
                  <span>{batchResult.adapter_used}</span>
                  <span aria-hidden="true">·</span>
                  <span>Harbor 0.25</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadJsonl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download tasks.jsonl</span>
              </button>
            </div>

            {isDemo && (
              <div className="mt-4 px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                <strong>DEMO DATA:</strong> Showing simulated Track 1 blueprints because no real <span className="font-mono">tasks/tasks.jsonl</span> output is currently loaded from disk.
              </div>
            )}

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-3">feature_id</th>
                    <th className="py-2.5 pr-3">click area</th>
                    <th className="py-2.5 pr-3 text-right">nop</th>
                    <th className="py-2.5 pr-3 text-right">oracle</th>
                    <th className="py-2.5 pr-3 text-right">mutation</th>
                    <th className="py-2.5 pr-3">status</th>
                    <th className="py-2.5 text-right">inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {batchResult.tasks.map((task) => (
                    <tr
                      key={task.feature_id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 pr-3 font-mono font-medium text-slate-900">
                        <div>{task.feature_id}</div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          {task.varies_axis}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-slate-700 whitespace-nowrap">
                        {task.click_area}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-700">
                        {formatReward(task.nop_reward)}
                      </td>
                      <td
                        className={`py-3 pr-3 text-right font-mono font-semibold tabular-nums ${
                          task.oracle_reward === 1.0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatReward(task.oracle_reward)}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {task.mutation_score
                          ? `${task.mutation_score.caught}/${task.mutation_score.total}`
                          : 'N/A'}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`font-mono font-semibold ${
                            task.verified ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {task.status_label}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectTask(task)}
                          className="font-medium text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-2">
                <span className="font-mono">{batchResult.source_path ?? `${config.out_dir}/tasks.jsonl`}</span>
                {isDemo && <span className="font-mono text-amber-800">DEMO DATA</span>}
              </div>
              <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
                {batchResult.tasks_jsonl}
              </pre>
            </div>
          </section>

          {/* Enforced Variation Audit Log */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Variation &amp; Scope Audit
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Case-insensitive axis guard + Track 1 scope rules.
                </p>
              </div>
              {isDemo && (
                <span className="text-[11px] font-mono font-semibold text-amber-800 whitespace-nowrap">
                  DEMO DATA
                </span>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {batchResult.ideation_log.map((ev, idx) => (
                <div
                  key={`${ev.slot}-${ev.attempt}-${idx}`}
                  className="pb-3 border-b border-slate-100 last:border-0 last:pb-0 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-500 tabular-nums">
                      Slot {ev.slot} · Try {ev.attempt}
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        ev.accepted ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {ev.accepted ? 'ACCEPTED' : 'REJECTED'}
                    </span>
                  </div>
                  <div className="font-mono text-slate-900 font-medium mt-1">
                    {ev.proposed_axis}
                  </div>
                  <div className="text-slate-600 mt-0.5">{ev.reason}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
