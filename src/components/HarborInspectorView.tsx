import React, { useMemo, useState } from 'react';
import { Check, Copy, FileCode2, FolderOpen, Play } from 'lucide-react';
import { CLICK_BASE_COMMIT } from '../data/sampleRepo';
import type { BatchResult, TaskOutcome } from '../types/factory';

interface HarborInspectorViewProps {
  batchResult: BatchResult | null;
  tasks: TaskOutcome[];
  selectedFeatureId: string | null;
  onSelectFeatureId: (id: string) => void;
  onLoadDemo: () => void;
  onReloadDisk: () => void;
  loading: boolean;
}

function formatReward(val: number | null): string {
  if (val === null || Number.isNaN(val)) return 'null';
  return val.toFixed(1);
}

export const HarborInspectorView: React.FC<HarborInspectorViewProps> = ({
  batchResult,
  tasks,
  selectedFeatureId,
  onSelectFeatureId,
  onLoadDemo,
  onReloadDisk,
  loading,
}) => {
  const activeTask = useMemo(
    () => tasks.find((t) => t.feature_id === selectedFeatureId) ?? tasks[0] ?? null,
    [tasks, selectedFeatureId]
  );

  const fileEntries = useMemo(() => {
    if (!activeTask) return [];
    const hf = activeTask.harbor_files;
    const entries: { path: string; content: string }[] = [
      { path: 'instruction.md', content: hf['instruction.md'] },
      { path: 'task.toml', content: hf['task.toml'] },
      { path: 'environment/Dockerfile', content: hf['environment/Dockerfile'] },
      { path: 'solution/solve.sh', content: hf['solution/solve.sh'] },
      { path: 'solution/solution.patch', content: hf['solution/solution.patch'] },
      { path: 'tests/test.sh', content: hf['tests/test.sh'] },
      { path: hf.feature_test_path, content: hf.feature_test_code },
      { path: 'tests/fail_to_pass.json', content: hf['tests/fail_to_pass.json'] },
      { path: 'tests/pass_to_pass.json', content: hf['tests/pass_to_pass.json'] },
      { path: 'tests/compute_reward.py', content: hf['tests/compute_reward.py'] },
    ];
    if (hf['validation_report.json']) {
      entries.push({
        path: 'validation_report.json',
        content: hf['validation_report.json'],
      });
    }
    if (activeTask.lint_output) {
      entries.push({
        path: `evidence/${activeTask.feature_id}/lint.txt`,
        content: activeTask.lint_output,
      });
    }
    return entries;
  }, [activeTask]);

  const [selectedFile, setSelectedFile] = useState<string>('instruction.md');
  const [copied, setCopied] = useState(false);

  const currentFile =
    fileEntries.find((f) => f.path === selectedFile) ?? fileEntries[0] ?? null;

  if (!activeTask) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          No Harbor 0.25 Task Bundle Loaded
        </h2>
        <p className="text-sm text-slate-600 max-w-xl mx-auto">
          Harbor Inspector reads real task folders from <span className="font-mono text-slate-800">tasks/&lt;feature_id&gt;/</span>, <span className="font-mono text-slate-800">validation_report.json</span>, and <span className="font-mono text-slate-800">evidence/</span>. Run the CLI against <span className="font-mono text-slate-800">pallets/click</span> (<span className="font-mono text-slate-800">{CLICK_BASE_COMMIT}</span>) or load labeled demo data to inspect the 10-file layout.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={onReloadDisk}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Reload Real Results</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Load DEMO DATA</span>
          </button>
        </div>
      </div>
    );
  }

  const isDemo = activeTask.data_source === 'demo';
  const repoName = batchResult?.repo_name || 'pallets/click';
  const commitSha = batchResult?.commit_sha || CLICK_BASE_COMMIT;
  const mutationPct =
    activeTask.mutation_score && activeTask.mutation_score.total > 0
      ? Math.round((activeTask.mutation_score.caught / activeTask.mutation_score.total) * 100)
      : null;

  const handleCopy = async () => {
    if (!currentFile) return;
    await navigator.clipboard.writeText(currentFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Task Selector & Honesty Banner */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {tasks.map((task) => {
              const active = task.feature_id === activeTask.feature_id;
              return (
                <button
                  key={task.feature_id}
                  type="button"
                  onClick={() => onSelectFeatureId(task.feature_id)}
                  className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {task.feature_id}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
            {isDemo ? (
              <span className="px-2 py-0.5 text-[11px] font-mono font-bold tracking-wide text-amber-800 bg-amber-50 border border-amber-300 rounded">
                DEMO DATA
              </span>
            ) : (
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold tracking-wide text-emerald-800 bg-emerald-50 border border-emerald-300 rounded">
                REAL DISK DATA
              </span>
            )}
            <span className="font-mono">{activeTask.task_dir}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono font-semibold ${
                activeTask.verified ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {activeTask.status_label}
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>
            Repo: <span className="font-mono font-medium text-slate-900">{repoName}</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="break-all">
            base_commit: <span className="font-mono font-medium text-slate-900">{commitSha}</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Axis: <span className="font-mono text-slate-900">{activeTask.varies_axis}</span>
          </span>
        </div>

        {/* Required Per-Task Harbor Evaluation Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-4 border-t border-slate-100">
          <div>
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              nop reward
            </div>
            <div
              className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                activeTask.nop_reward === 0.0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {formatReward(activeTask.nop_reward)}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              oracle reward
            </div>
            <div
              className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                activeTask.oracle_reward === 1.0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatReward(activeTask.oracle_reward)}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              feature tests
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {activeTask.feature_tests_count}
            </div>
            <div className="text-[11px] font-mono text-slate-500">fail_to_pass.json</div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              regression tests
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {activeTask.regression_tests_count}
            </div>
            <div className="text-[11px] font-mono text-slate-500">pass_to_pass.json</div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              mutation score
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
              {activeTask.mutation_score
                ? `${activeTask.mutation_score.caught}/${activeTask.mutation_score.total}`
                : 'N/A'}
            </div>
            <div className="text-[11px] font-mono text-slate-500">
              {mutationPct !== null ? `${mutationPct}% caught` : 'no report in evidence/'}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              click area touched
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-900 leading-snug">
              {activeTask.click_area}
            </div>
            <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
              {activeTask.touched_modules.join(', ')}
            </div>
          </div>
        </div>
      </section>

      {/* Self-Healing Solver Trace + Docker Verdict */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Self-Healing Reference Solver Trace
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Throwaway Docker validation loop in <span className="font-mono">reference_solver.generate_reference</span>.
              </p>
            </div>
            {isDemo && (
              <span className="text-[11px] font-mono font-semibold text-amber-800 whitespace-nowrap">
                DEMO DATA
              </span>
            )}
          </div>

          <div className="mt-4 space-y-4">
            {activeTask.reference_attempt.traces.map((trace) => (
              <div
                key={trace.attempt}
                className="pb-4 border-b border-slate-100 last:border-0 last:pb-0"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    Attempt {trace.attempt}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums text-slate-500">
                      {trace.duration_ms} ms
                    </span>
                    <span
                      className={`font-mono font-semibold ${
                        trace.status === 'passed' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {trace.status === 'passed' ? 'ORACLE PASS' : 'ORACLE FAIL'}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-600 mt-1">{trace.summary}</p>
                <pre className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-mono text-slate-800 overflow-x-auto">
                  {trace.pytest_output}
                </pre>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Dual-Trial Docker Validation Verdict
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Image <span className="font-mono">{activeTask.validation_report.docker_image}</span> · Patch applied via <span className="font-mono">cd /app &amp;&amp; git apply /solution/solution.patch</span>.
              </p>
            </div>
            {isDemo && (
              <span className="text-[11px] font-mono font-semibold text-amber-800 whitespace-nowrap">
                DEMO DATA
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-4 pb-5 border-b border-slate-100 text-xs">
            <div>
              <div className="text-slate-500">task_is_solvable</div>
              <div
                className={`font-mono font-semibold mt-1 ${
                  activeTask.validation_report.verdict.task_is_solvable
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {String(activeTask.validation_report.verdict.task_is_solvable)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">feature_test_discriminates</div>
              <div
                className={`font-mono font-semibold mt-1 ${
                  activeTask.validation_report.verdict.feature_test_discriminates
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {String(activeTask.validation_report.verdict.feature_test_discriminates)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">regression_isolated</div>
              <div
                className={`font-mono font-semibold mt-1 ${
                  activeTask.validation_report.verdict.regression_isolated
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {String(activeTask.validation_report.verdict.regression_isolated)}
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-3 text-xs">
            <div>
              <div className="flex items-center justify-between font-medium text-slate-800">
                <span>Oracle Trial (solution.patch Applied)</span>
                <span className="font-mono tabular-nums text-slate-600">
                  reward={formatReward(activeTask.validation_report.oracle_trial.reward)} ·{' '}
                  {activeTask.validation_report.oracle_trial.passed_tests} passed /{' '}
                  {activeTask.validation_report.oracle_trial.failed_tests} failed
                </span>
              </div>
              <pre className="mt-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px] text-slate-700 overflow-x-auto">
                {activeTask.validation_report.oracle_trial.full_output}
              </pre>
            </div>
            <div>
              <div className="flex items-center justify-between font-medium text-slate-800">
                <span>Baseline / nop Trial (Pinned pallets/click Commit)</span>
                <span className="font-mono tabular-nums text-slate-600">
                  reward={formatReward(activeTask.validation_report.baseline_trial.reward)} ·{' '}
                  {activeTask.validation_report.baseline_trial.passed_tests} passed /{' '}
                  {activeTask.validation_report.baseline_trial.failed_tests} failed
                </span>
              </div>
              <pre className="mt-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-[11px] text-slate-700 overflow-x-auto">
                {activeTask.validation_report.baseline_trial.full_output}
              </pre>
            </div>
          </div>
        </section>
      </div>

      {/* Harbor 0.25.x Task Directory Contract Viewer */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-900">
              Harbor 0.25 Task File Tree ({activeTask.feature_id}/ — {fileEntries.length} files)
            </span>
            {isDemo && (
              <span className="text-[11px] font-mono font-semibold text-amber-800">
                DEMO DATA
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy file'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4">
          <div className="border-b md:border-b-0 md:border-r border-slate-200 p-3 space-y-1 bg-slate-50/60">
            {fileEntries.map((file) => {
              const active = currentFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedFile(file.path)}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs font-mono text-left transition-colors ${
                    active
                      ? 'bg-slate-900 text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{file.path}</span>
                </button>
              );
            })}
          </div>

          <div className="md:col-span-3 p-0 bg-slate-900 overflow-x-auto">
            <pre className="p-5 text-xs font-mono text-slate-100 leading-relaxed">
              {currentFile?.content}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
};
