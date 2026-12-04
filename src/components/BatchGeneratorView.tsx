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

  const cliCommandPreview = `python pipeline/cli.py generate --repo ${config.repo_root} --adapter ${config.adapter} --count ${config.task_count} --out ${config.out_dir} --base-commit ${config.base_commit} --model ${config.model}`;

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
              Track 1 Harbor 0.25.x generator targeting <span className="font-mono text-slate-700">pallets/click</span> with pinned 40-char commit validation and enforced feature variation.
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
                    repo_root: nextAdapter === 'click' ? 'repos/click' : 'sample_repo',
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
                  <span className="font-mono">Commit {batchResult.commit_sha.slice(0, 12)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Harbor 0.25.x</span>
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
              Variation & Scope Audit
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 pb-4 border-b border-slate-100">
              Case-insensitive axis guard + Track 1 scope rules (new features only, no bug fixes/exploits/network).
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
