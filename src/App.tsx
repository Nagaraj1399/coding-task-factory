import { useEffect, useState } from 'react';
import { Menu, Play } from 'lucide-react';
import { AdapterRepoView } from './components/AdapterRepoView';
import { BatchGeneratorView } from './components/BatchGeneratorView';
import { HarborInspectorView } from './components/HarborInspectorView';
import { HardeningSuiteView } from './components/HardeningSuiteView';
import { PythonSourceView } from './components/PythonSourceView';
import { NavSection, Sidebar } from './components/Sidebar';
import type { BatchResult, PipelineConfig, TaskOutcome } from './types/factory';

const DEFAULT_CONFIG: PipelineConfig = {
  repo_root: 'repos/click',
  package_dir: 'src/click',
  test_dir: 'tests',
  task_count: 5,
  model: 'openai/gpt-oss-120b',
  out_dir: 'tasks_click',
  max_ideation_retries: 3,
  adapter: 'click',
  repo_url: 'https://github.com/pallets/click',
  base_commit: 'cf19179e8e2fd54c601378cec9e0d21bb12b6fb1',
  license: 'BSD-3-Clause',
  language: 'python',
  test_command: 'pytest',
};

const SECTION_TITLES: Record<NavSection, string> = {
  batch: 'Batch Generator',
  inspector: 'Harbor Inspector',
  adapters: 'Adapter & Repo',
  hardening: 'Hardening Suite',
  source: 'Python Modules',
};

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('batch');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [config, setConfig] = useState<PipelineConfig>(DEFAULT_CONFIG);
  const [batchResult, setBatchResult] = useState<BatchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const [selectedModulePath, setSelectedModulePath] = useState<string | null>(null);

  const runBatch = async (options?: {
    maxSolverAttempts?: number;
    simulateDuplicateCollision?: boolean;
    simulateOracleFailure?: boolean;
    simulateDockerUnavailable?: boolean;
  }) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/batch/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config,
          options: options ?? {
            maxSolverAttempts: 3,
            simulateDuplicateCollision: true,
            simulateOracleFailure: false,
            simulateDockerUnavailable: false,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Batch pipeline failed.');
        return;
      }
      setBatchResult(data);
      if (data.tasks?.length && !selectedFeatureId) {
        setSelectedFeatureId(data.tasks[0].feature_id);
      }
    } catch {
      setErrorMsg('Network error communicating with Coding Task Factory API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runBatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInspectTask = (task: TaskOutcome) => {
    setSelectedFeatureId(task.feature_id);
    setActiveSection('inspector');
  };

  const handleOpenModule = (path: string) => {
    setSelectedModulePath(path);
    setActiveSection('source');
  };

  const verifiedCount = batchResult
    ? batchResult.tasks.filter((t) => t.verified).length
    : 0;
  const totalCount = batchResult ? batchResult.tasks.length : 0;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        taskCount={totalCount}
        verifiedCount={verifiedCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Coding Task Factory
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">
                {SECTION_TITLES[activeSection]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setActiveSection('batch');
              void runBatch();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{loading ? 'Running...' : 'Run Batch'}</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {activeSection === 'batch' && (
            <BatchGeneratorView
              config={config}
              onChangeConfig={setConfig}
              batchResult={batchResult}
              loading={loading}
              errorMsg={errorMsg}
              onRunBatch={runBatch}
              onInspectTask={handleInspectTask}
            />
          )}

          {activeSection === 'inspector' && (
            <HarborInspectorView
              tasks={batchResult?.tasks ?? []}
              selectedFeatureId={selectedFeatureId}
              onSelectFeatureId={setSelectedFeatureId}
            />
          )}

          {activeSection === 'adapters' && <AdapterRepoView />}

          {activeSection === 'hardening' && (
            <HardeningSuiteView onOpenModule={handleOpenModule} />
          )}

          {activeSection === 'source' && (
            <PythonSourceView
              selectedPath={selectedModulePath}
              onSelectPath={setSelectedModulePath}
            />
          )}
        </main>
      </div>
    </div>
  );
}
