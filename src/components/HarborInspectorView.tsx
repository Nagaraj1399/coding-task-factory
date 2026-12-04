import React, { useMemo, useState } from 'react';
import { Check, Copy, FileCode2 } from 'lucide-react';
import type { TaskOutcome } from '../types/factory';

interface HarborInspectorViewProps {
  tasks: TaskOutcome[];
  selectedFeatureId: string | null;
  onSelectFeatureId: (id: string) => void;
}

export const HarborInspectorView: React.FC<HarborInspectorViewProps> = ({
  tasks,
  selectedFeatureId,
  onSelectFeatureId,
}) => {
  const activeTask = useMemo(
    () => tasks.find((t) => t.feature_id === selectedFeatureId) ?? tasks[0] ?? null,
    [tasks, selectedFeatureId]
  );

  const fileEntries = useMemo(() => {
    if (!activeTask) return [];
    const hf = activeTask.harbor_files;
    return [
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
  }, [activeTask]);

  const [selectedFile, setSelectedFile] = useState<string>('instruction.md');
  const [copied, setCopied] = useState(false);

  const currentFile =
    fileEntries.find((f) => f.path === selectedFile) ?? fileEntries[0] ?? null;

  if (!activeTask) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="text-sm text-slate-600">
          No Harbor task bundle is currently loaded. Run a batch from Batch Generator to inspect generated task directories.
        </p>
      </div>
    );
  }

  const handleCopy = async () => {
    if (!currentFile) return;
    await navigator.clipboard.writeText(currentFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Task Selector Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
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

          <div className="flex items-center gap-3 text-xs text-slate-600">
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
      </section>

      {/* Self-Healing Solver Trace + Docker Verdict */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900">
            Self-Healing Reference Solver Trace
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 pb-4 border-b border-slate-100">
            Throwaway Docker validation loop in <span className="font-mono">reference_solver.generate_reference</span>.
          </p>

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
          <h3 className="text-base font-semibold text-slate-900">
            Dual-Trial Docker Validation Verdict
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 pb-4 border-b border-slate-100">
            Image <span className="font-mono">{activeTask.validation_report.docker_image}</span> · Patch applied via <span className="font-mono">cd /app && git apply /solution/solution.patch</span>.
          </p>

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
                  reward={activeTask.validation_report.oracle_trial.reward} ·{' '}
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
                <span>Baseline Trial (Pinned pallets/click Commit)</span>
                <span className="font-mono tabular-nums text-slate-600">
                  reward={activeTask.validation_report.baseline_trial.reward} ·{' '}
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

      {/* Harbor 0.25.x Task Directory Contract Viewer (exact 10 files) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="text-sm font-semibold text-slate-900">
            Harbor 0.25.x Task Layout ({activeTask.feature_id}/ — {fileEntries.length} files)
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
