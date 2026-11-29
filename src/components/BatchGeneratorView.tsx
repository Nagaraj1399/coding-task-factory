import React, { useState } from 'react';
import { Download, Play, RotateCcw, Terminal } from 'lucide-react';
import type { BatchResult, PipelineConfig, TaskOutcome } from '../types/factory';

interface BatchGeneratorViewProps {
  config: PipelineConfig;
  onChangeConfig: (next: PipelineConfig) => void;
  batchResult: BatchResult | null;
  loading: boolean;
  errorMsg: string | null;
  onRunBatch: (options: {
    maxSolverAttempts: number;
    simulateDuplicateCollision: boolean;
    simulateOracleFailure: boolean;
    simulateDockerUnavailable: boolean;
  }) => void;
  onInspectTask: (task: TaskOutcome) => void;
}

export const BatchGeneratorView: React.FC<BatchGeneratorViewProps> = ({
  config,
  onChangeConfig,
  batchResult,
  loading,
  errorMsg,
  onRunBatch,
  onInspectTask,
}) => {
  const [configMode, setConfigMode] = useState<'form' | 'toml'>('form');
  const [tomlDraft, setTomlDraft] = useState<string>(
    `repo_root = "${config.repo_root}"\npackage_dir = "${config.package_dir}"\ntest_dir = "${config.test_dir}"\ntask_count = ${config.task_count}\nmodel = "${config.model}"\nout_dir = "${config.out_dir}"\nmax_ideation_retries = ${config.max_ideation_retries}\nadapter = "${config.adapter}"`
  );
  const [tomlValidation, setTomlValidation] = useState<string | null>(null);
  const [maxSolverAttempts, setMaxSolverAttempts] = useState<number>(3);
  const [simulateDuplicateCollision, setSimulateDuplicateCollision] = useState<boolean>(true);
  const [simulateOracleFailure, setSimulateOracleFailure] = useState<boolean>(false);
  const [simulateDockerUnavailable, setSimulateDockerUnavailable] = useState<boolean>(false);

  const syncTomlFromConfig = (cfg: PipelineConfig) => {
    setTomlDraft(
      `repo_root = "${cfg.repo_root}"\npackage_dir = "${cfg.package_dir}"\ntest_dir = "${cfg.test_dir}"\ntask_count = ${cfg.task_count}\nmodel = "${cfg.model}"\nout_dir = "${cfg.out_dir}"\nmax_ideation_retries = ${cfg.max_ideation_retries}\nadapter = "${cfg.adapter}"`
    );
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

  const cliCommandPreview = `python pipeline/cli.py generate --repo ${config.repo_root} --count ${config.task_count} --out ${config.out_dir} --model ${config.model} --adapter ${config.adapter}`;

  return (
    <div className="space-y-6">
      {/* Configuration & Execution Controls */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Pipeline Configuration & Batch Runner
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Configure <span className="font-mono text-slate-700">PipelineConfig</span> flags, enforce axis variation, and trigger self-healing Harbor scaffolding.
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
              <span className="block text-xs font-medium text-slate-600 mb-1.5">repo_root</span>
              <input
                type="text"
                value={config.repo_root}
                onChange={(e) => onChangeConfig({ ...config, repo_root: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">adapter</span>
              <select
                value={config.adapter}
                onChange={(e) => onChangeConfig({ ...config, adapter: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="shelfkeeper_demo">shelfkeeper_demo</option>
                <option value="innodata_real">innodata_real (unregistered spike)</option>
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1.5">task_count</span>
              <input
                type="number"
                min={1}
                max={6}
                value={config.task_count}
                onChange={(e) =>
                  onChangeConfig({ ...config, task_count: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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
              <span className="block text-xs font-medium text-slate-600 mb-1.5">max_ideation_retries</span>
              <input
                type="number"
                min={1}
                max={6}
                value={config.max_ideation_retries}
                onChange={(e) =>
                  onChangeConfig({
                    ...config,
                    max_ideation_retries: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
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

            <div className="flex flex-col justify-end">
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  onRunBatch({
                    maxSolverAttempts,
                    simulateDuplicateCollision,
                    simulateOracleFailure,
                    simulateDockerUnavailable,
                  })
                }
                className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 shrink-0" />
                <span>{loading ? 'Running Batch...' : 'Generate Batch'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-5 space-y-3">
            <textarea
              rows={8}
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
                    Matches <span className="font-mono">ictf_config.load_config(path)</span> schema.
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
                    onRunBatch({
                      maxSolverAttempts,
                      simulateDuplicateCollision,
                      simulateOracleFailure,
                      simulateDockerUnavailable,
                    })
                  }
                  className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 shrink-0" />
                  <span>{loading ? 'Running...' : 'Run with Config'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Simulation toggles for hardening behaviors */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateDuplicateCollision}
                onChange={(e) => setSimulateDuplicateCollision(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Inject duplicate axis collision (tests retry guard)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={simulateOracleFailure}
                onChange={(e) => setSimulateOracleFailure(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Force final task Oracle failure (verifies UNVERIFIED flag)</span>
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
            <span>Reset checks</span>
          </button>
        </div>

        {/* CLI Invocation Preview */}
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

      {/* Summary Table & Ideation Guard Log */}
      {batchResult && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Batch Summary Table
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                  <span>Adapter: {batchResult.adapter_used}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">Commit {batchResult.commit_sha.slice(0, 7)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Clean Replace Mode</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadJsonl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download tasks.jsonl</span>
              </button>
            </div>

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">feature_id</th>
                    <th className="py-2.5 pr-4">varies_axis</th>
                    <th className="py-2.5 pr-4">verified</th>
                    <th className="py-2.5 pr-4 text-right">attempts</th>
                    <th className="py-2.5 text-right">inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {batchResult.tasks.map((task) => (
                    <tr
                      key={task.feature_id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 pr-4 font-mono text-xs font-medium text-slate-900">
                        {task.feature_id}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                        {task.varies_axis}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            task.verified ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {task.status_label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {task.attempts_used}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectTask(task)}
                          className="text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                        >
                          Open Harbor dir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-600 mb-2">
                {config.out_dir}/tasks.jsonl
              </div>
              <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
                {batchResult.tasks_jsonl}
              </pre>
            </div>
          </section>

          {/* Enforced Variation Audit Log */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-semibold text-slate-900">
              Variation Guard Audit
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 pb-4 border-b border-slate-100">
              Case-insensitive + normalized whitespace check against <span className="font-mono">used_axes</span>.
            </p>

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
