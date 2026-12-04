import React, { useState } from 'react';
import { CLICK_REPO_SUMMARY } from '../data/sampleRepo';

export const AdapterRepoView: React.FC = () => {
  const [selectedModulePath, setSelectedModulePath] = useState<string>(
    CLICK_REPO_SUMMARY.modules[0].path
  );

  const selectedModule =
    CLICK_REPO_SUMMARY.modules.find((m) => m.path === selectedModulePath) ??
    CLICK_REPO_SUMMARY.modules[0];

  return (
    <div className="space-y-6">
      {/* Adapter Registry */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-lg font-semibold text-slate-900">
          Adapter Registry & Track 1 Target Seam
        </h2>
        <p className="text-sm text-slate-500 mt-0.5 pb-5 border-b border-slate-100">
          <span className="font-mono text-slate-700">RepoAdapter</span> defines a single-method <span className="font-mono text-slate-700">summarize(repo_root: str) -&gt; RepoSummary</span> contract. Only Track 1 approved repositories (<span className="font-mono text-slate-700">pallets/click</span>) are used for submissions.
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">adapter key</th>
                <th className="py-2.5 pr-4">implementation</th>
                <th className="py-2.5 pr-4">role</th>
                <th className="py-2.5">target layout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              <tr>
                <td className="py-3 pr-4 font-mono font-semibold text-slate-900">click</td>
                <td className="py-3 pr-4 font-mono text-slate-700">adapters.click_adapter.ClickAdapter</td>
                <td className="py-3 pr-4 font-mono font-semibold text-emerald-700">DEFAULT (TRACK 1)</td>
                <td className="py-3 text-slate-600 font-mono break-all">
                  https://github.com/pallets/click · package_dir=&quot;src/click&quot;, test_dir=&quot;tests&quot;, base_commit=&quot;{CLICK_REPO_SUMMARY.commit_sha}&quot;
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono font-semibold text-slate-900">shelfkeeper_demo</td>
                <td className="py-3 pr-4 font-mono text-slate-500">adapters.shelfkeeper_demo.ShelfKeeperAdapter</td>
                <td className="py-3 pr-4 font-mono font-semibold text-slate-500">OFFLINE TEST FIXTURE</td>
                <td className="py-3 text-slate-600">
                  Local unit-test fixture only — not permitted as a submission target
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* RepoSummary AST & Covered Areas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">RepoSummary Snapshot</h3>
            <div className="text-xs text-slate-500 mt-1 space-y-1">
              <div>
                Repository: <span className="font-mono text-slate-800">{CLICK_REPO_SUMMARY.repo_name}</span>
              </div>
              <div>
                URL: <span className="font-mono text-slate-800">{CLICK_REPO_SUMMARY.repo_url}</span>
              </div>
              <div>
                Base Commit: <span className="font-mono text-slate-800 break-all">{CLICK_REPO_SUMMARY.commit_sha}</span>
              </div>
              <div>
                Package: <span className="font-mono text-slate-800">{CLICK_REPO_SUMMARY.package_dir}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-xs font-semibold text-slate-700 mb-2">
              Already-Covered Upstream Areas ({CLICK_REPO_SUMMARY.covered_feature_areas.length})
            </h4>
            <ul className="space-y-1.5 text-xs text-slate-600 max-h-[240px] overflow-y-auto pr-1">
              {CLICK_REPO_SUMMARY.covered_feature_areas.map((area) => (
                <li key={area} className="py-1 border-b border-slate-100 last:border-0">
                  {area}
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-xs font-semibold text-slate-700 mb-2">
              Baseline Regression Tests ({CLICK_REPO_SUMMARY.existing_tests.length})
            </h4>
            <ul className="space-y-1.5 text-xs font-mono text-slate-600">
              {CLICK_REPO_SUMMARY.existing_tests.map((testName) => (
                <li key={testName} className="py-1 border-b border-slate-100 last:border-0 truncate">
                  {testName}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                pallets/click Target Modules (AST Summary)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Module symbols extracted from <span className="font-mono">src/click/*.py</span> by <span className="font-mono">ClickAdapter.summarize()</span>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {CLICK_REPO_SUMMARY.modules.map((mod) => (
                <button
                  key={mod.path}
                  type="button"
                  onClick={() => setSelectedModulePath(mod.path)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap ${
                    selectedModule.path === mod.path
                      ? 'bg-white text-slate-900 shadow-xs font-medium'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mod.path.replace('src/click/', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span>
              Classes:{' '}
              <span className="font-mono text-slate-900">
                {selectedModule.classes.length ? selectedModule.classes.join(', ') : 'none'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Functions:{' '}
              <span className="font-mono text-slate-900">
                {selectedModule.functions.length ? selectedModule.functions.join(', ') : 'none'}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{selectedModule.lines} lines</span>
          </div>

          <pre className="p-5 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {selectedModule.content}
          </pre>
        </section>
      </div>
    </div>
  );
};
