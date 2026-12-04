import { useEffect, useState } from 'react';
import { FolderOpen, Menu, Play } from 'lucide-react';
import { AdapterRepoView } from './components/AdapterRepoView';
import { BatchGeneratorView } from './components/BatchGeneratorView';
import { HarborInspectorView } from './components/HarborInspectorView';
import { HardeningSuiteView } from './components/HardeningSuiteView';
import { PythonSourceView } from './components/PythonSourceView';
import { NavSection, Sidebar } from './components/Sidebar';
import { VariationMapView } from './components/VariationMapView';
import { CLICK_BASE_COMMIT, CLICK_REPO_URL } from './data/sampleRepo';
import type {
  BatchResult,
  PipelineConfig,
  TaskOutcome,
  WorkspaceResultsResponse,
} from './types/factory';

const DEFAULT_CONFIG: PipelineConfig = {
  repo_root: './click',
  package_dir: 'src/click',
  test_dir: 'tests',
  task_count: 5,
  model: 'openai/gpt-oss-120b',
  out_dir: 'tasks',
  max_ideation_retries: 3,
  adapter: 'click',
  repo_url: CLICK_REPO_URL,
  base_commit: CLICK_BASE_COMMIT,
  license: 'BSD-3-Clause',
  language: 'python',
  test_command: 'pytest',
};

const SECTION_TITLES: Record<NavSection, string> = {
  batch: 'Batch Generator',
  variation: 'Variation Map',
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
  const [searchedDirs, setSearchedDirs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const [selectedModulePath, setSelectedModulePath] = useState<string | null>(null);

  const loadRealDiskResults = async (outDir?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = outDir ? `?outDir=${encodeURIComponent(outDir)}` : '';
      const res = await fetch(`/api/workspace/results${qs}`);
      const data: WorkspaceResultsResponse = await res.json();
      setSearchedDirs(data.searched_dirs ?? []);
      if (data.found && data.result) {
        setBatchResult(data.result);
        setConfig((prev) => ({
          ...prev,
          out_dir: data.source_dir ?? prev.out_dir,
          base_commit: data.result!.commit_sha,
          task_count: data.result!.tasks.length,
        }));
        if (data.result.tasks.length > 0) {
          setSelectedFeatureId(data.result.tasks[0].feature_id);
        }
      } else {
        setBatchResult(null);
        setSelectedFeatureId(null);
      }
    } catch {
      setErrorMsg('Failed to read workspace task files from disk.');
    } finally {
      setLoading(false);
    }
  };

  const runDemoSimulation = async (options?: {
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
        setErrorMsg(data.message || 'Batch pipeline simulation failed.');
        return;
      }
      setBatchResult(data);
      if (data.tasks?.length) {
        setSelectedFeatureId(data.tasks[0].feature_id);
      }
    } catch {
      setErrorMsg('Network error communicating with Coding Task Factory API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRealDiskResults();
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
        dataSource={batchResult?.data_source ?? null}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb + Data Source on left, 2 clean actions on right */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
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
              {batchResult?.data_source === 'demo' && (
                <span className="ml-1 px-2 py-0.5 text-[10px] font-mono font-bold tracking-wide text-amber-800 bg-amber-50 border border-amber-300 rounded whitespace-nowrap shrink-0">
                  DEMO DATA
                </span>
              )}
              {batchResult?.data_source === 'real' && (
                <span className="ml-1 px-2 py-0.5 text-[10px] font-mono font-semibold tracking-wide text-emerald-800 bg-emerald-50 border border-emerald-300 rounded whitespace-nowrap shrink-0">
                  REAL DISK
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadRealDiskResults(config.out_dir)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reload Disk</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void runDemoSimulation()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{loading ? 'Loading...' : 'Load DEMO DATA'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {activeSection === 'batch' && (
            <BatchGeneratorView
              config={config}
              onChangeConfig={setConfig}
              batchResult={batchResult}
              searchedDirs={searchedDirs}
              loading={loading}
              errorMsg={errorMsg}
              onReloadRealResults={loadRealDiskResults}
              onRunDemoSimulation={runDemoSimulation}
              onInspectTask={handleInspectTask}
            />
          )}

          {activeSection === 'variation' && (
            <VariationMapView
              batchResult={batchResult}
              onInspectTask={handleInspectTask}
              onLoadDemo={() => void runDemoSimulation()}
              onReloadDisk={() => void loadRealDiskResults(config.out_dir)}
              loading={loading}
            />
          )}

          {activeSection === 'inspector' && (
            <HarborInspectorView
              batchResult={batchResult}
              tasks={batchResult?.tasks ?? []}
              selectedFeatureId={selectedFeatureId}
              onSelectFeatureId={setSelectedFeatureId}
              onLoadDemo={() => void runDemoSimulation()}
              onReloadDisk={() => void loadRealDiskResults(config.out_dir)}
              loading={loading}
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
