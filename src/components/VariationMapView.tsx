import React, { useMemo } from 'react';
import { ArrowUpRight, CheckCircle2, FolderOpen, Play } from 'lucide-react';
import { CLICK_AREAS, CLICK_BASE_COMMIT } from '../data/sampleRepo';
import type { BatchResult, TaskOutcome } from '../types/factory';

interface VariationMapViewProps {
  batchResult: BatchResult | null;
  onInspectTask: (task: TaskOutcome) => void;
  onLoadDemo: () => void;
  onReloadDisk: () => void;
  loading: boolean;
}

function formatReward(val: number | null): string {
  if (val === null || Number.isNaN(val)) return 'null';
  return val.toFixed(1);
}

export const VariationMapView: React.FC<VariationMapViewProps> = ({
  batchResult,
  onInspectTask,
  onLoadDemo,
  onReloadDisk,
  loading,
}) => {
  const tasks = batchResult?.tasks ?? [];

  const areaRows = useMemo(() => {
    const ordered = new Set<string>(CLICK_AREAS);
    for (const t of tasks) {
      if (t.click_area) ordered.add(t.click_area);
    }
    return Array.from(ordered);
  }, [tasks]);

  const uniqueAreasCovered = useMemo(
    () => new Set(tasks.map((t) => t.click_area)).size,
    [tasks]
  );

  const uniqueAxesCount = useMemo(
    () => new Set(tasks.map((t) => t.varies_axis.trim().toLowerCase())).size,
    [tasks]
  );

  if (!batchResult || tasks.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          No Pipeline Batch Loaded for Variation Map
        </h2>
        <p className="text-sm text-slate-600 max-w-xl mx-auto">
          No real pipeline output was found on disk (<span className="font-mono text-slate-800">tasks/tasks.jsonl</span>). Run the CLI against <span className="font-mono text-slate-800">pallets/click</span> at commit <span className="font-mono text-slate-800">{CLICK_BASE_COMMIT}</span>, or load the clearly labeled demo sample to inspect the 5-area Click variation matrix.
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

  const isDemo = batchResult.data_source === 'demo';

  return (
    <div className="space-y-6">
      {/* Data Source & Target Commit Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Click Subsystem Variation Map
              </h2>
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
            <p className="text-sm text-slate-500 mt-1">
              Maps all {tasks.length} generated tasks against distinct <span className="font-mono text-slate-700">{batchResult.repo_name || 'pallets/click'}</span> subsystems to demonstrate non-overlapping variation axes and module coverage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-600 shrink-0">
            <div>
              <span className="text-slate-400">Areas covered: </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {uniqueAreasCovered}/{areaRows.length}
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <div>
              <span className="text-slate-400">Distinct axes: </span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {uniqueAxesCount}/{tasks.length}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
          <span>
            Repo: <span className="font-mono font-medium text-slate-900">{batchResult.repo_name || 'pallets/click'}</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="break-all">
            base_commit: <span className="font-mono font-medium text-slate-900">{batchResult.commit_sha}</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Source: <span className="font-mono text-slate-800">{batchResult.source_path ?? batchResult.config.out_dir}</span>
          </span>
        </div>

        {/* Coverage Matrix: Click Areas x 5 Tasks */}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-3 pr-4 min-w-[210px]">pallets/click Subsystem Area</th>
                {tasks.map((task, idx) => (
                  <th key={task.feature_id} className="py-3 px-3 text-center min-w-[140px]">
                    <button
                      type="button"
                      onClick={() => onInspectTask(task)}
                      className="inline-flex flex-col items-center gap-0.5 hover:text-blue-700 transition-colors"
                    >
                      <span className="font-mono text-[10px] text-slate-400">Task {idx + 1}</span>
                      <span className="font-mono text-xs text-slate-900 font-semibold max-w-[160px] truncate">
                        {task.feature_id}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {areaRows.map((area) => {
                const matchedTasks = tasks.filter((t) => t.click_area === area);
                return (
                  <tr key={area} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 pr-4 font-medium text-slate-900">
                      <div>{area}</div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        {matchedTasks.length > 0
                          ? Array.from(new Set(matchedTasks.flatMap((t) => t.touched_modules))).join(', ')
                          : 'Unassigned'}
                      </div>
                    </td>
                    {tasks.map((task) => {
                      const active = task.click_area === area;
                      return (
                        <td key={`${area}-${task.feature_id}`} className="py-3.5 px-3 text-center">
                          {active ? (
                            <button
                              type="button"
                              onClick={() => onInspectTask(task)}
                              className="inline-flex flex-col items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-50 border border-blue-200 text-blue-900 hover:bg-blue-100 transition-colors"
                            >
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span>Primary</span>
                              </span>
                              <span className="font-mono text-[10px] text-blue-700 max-w-[140px] truncate">
                                {task.varies_axis}
                              </span>
                            </button>
                          ) : (
                            <span className="font-mono text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Detailed Variation Breakdown Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Task-by-Task Differentiation &amp; Quality Metrics
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Each task isolates a distinct Click feature axis with independent feature tests, regression baselines, and reward verification.
            </p>
          </div>
          {isDemo && (
            <span className="text-xs font-mono text-amber-800 font-semibold">
              DEMO DATA — simulated metrics
            </span>
          )}
        </div>

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">feature_id</th>
                <th className="py-2.5 pr-4">click area touched</th>
                <th className="py-2.5 pr-4">variation_axis</th>
                <th className="py-2.5 pr-4">modules</th>
                <th className="py-2.5 pr-4 text-right">nop</th>
                <th className="py-2.5 pr-4 text-right">oracle</th>
                <th className="py-2.5 pr-4 text-right">F2P / P2P</th>
                <th className="py-2.5 pr-4 text-right">mutation</th>
                <th className="py-2.5 text-right">inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {tasks.map((task) => (
                <tr key={task.feature_id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 pr-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {task.feature_id}
                  </td>
                  <td className="py-3 pr-4 text-slate-800 whitespace-nowrap">
                    {task.click_area}
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-600 whitespace-nowrap">
                    {task.varies_axis}
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-600">
                    {task.touched_modules.join(', ')}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {formatReward(task.nop_reward)}
                  </td>
                  <td
                    className={`py-3 pr-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      task.oracle_reward === 1.0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatReward(task.oracle_reward)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {task.feature_tests_count} / {task.regression_tests_count}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {task.mutation_score
                      ? `${task.mutation_score.caught}/${task.mutation_score.total}`
                      : 'N/A'}
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onInspectTask(task)}
                      className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-800 hover:underline"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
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
