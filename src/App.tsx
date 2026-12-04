import { useState } from 'react';
import type { TaskOutcome } from './types/factory';
import type { NavSection } from './data/uiCopy';
import { useBatchRun } from './hooks/useBatchRun';
import { Sidebar } from './components/layout/Sidebar';
import { RunBatchPage } from './pages/RunBatchPage';
import { VariationMapPage } from './pages/VariationMapPage';
import { TaskPackagesPage } from './pages/TaskPackagesPage';
import { RepositoryPage } from './pages/RepositoryPage';
import { PipelineTestsPage } from './pages/PipelineTestsPage';
import { SourceCodePage } from './pages/SourceCodePage';

export interface AppProps {}

function repoNameFromUrl(url: string): string {
  const parts = url.replace(/\.git$/, '').replace(/\/$/, '').split('/');
  return parts.slice(-2).join('/') || url;
}

export default function App(_props: Readonly<AppProps>) {
  const batch = useBatchRun();
  const [section, setSection] = useState<NavSection>('batch');
  const [navOpen, setNavOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const result = batch.batchResult;
  const repoName = result?.repo_name || repoNameFromUrl(batch.config.repo_url);
  const tasks = result?.tasks ?? [];
  const openNav = () => setNavOpen(true);

  const go = (next: NavSection) => {
    setSection(next);
    window.scrollTo({ top: 0 });
  };

  const inspect = (task: TaskOutcome) => {
    setSelectedTaskId(task.feature_id);
    go('inspector');
  };

  return (
    <div className="min-h-screen flex bg-background text-on-background">
      <Sidebar
        active={section}
        onSelect={go}
        verified={result ? tasks.filter((t) => t.verified).length : null}
        total={result ? tasks.length : null}
        repoName={repoName}
        dataSource={result?.data_source ?? null}
        mobileOpen={navOpen}
        onCloseMobile={() => setNavOpen(false)}
      />
      <main className="flex-1 min-w-0">
        <div className="max-w-[1280px] px-md sm:px-xl py-lg sm:py-xl">
          {section === 'batch' && (
            <RunBatchPage
              config={batch.config}
              onChangeConfig={batch.setConfig}
              options={batch.options}
              onChangeOptions={batch.setOptions}
              onResetOptions={batch.resetOptions}
              batch={result}
              searchedDirs={batch.searchedDirs}
              loading={batch.loading}
              errorMsg={batch.errorMsg}
              onRunSample={() => void batch.runSample()}
              onLoadDisk={() => void batch.loadDisk(batch.config.out_dir)}
              onInspect={inspect}
              onOpenNav={openNav}
              repoName={repoName}
            />
          )}
          {section === 'variation' && (
            <VariationMapPage batch={result} onInspect={inspect} onGoToBatch={() => go('batch')} onOpenNav={openNav} />
          )}
          {section === 'inspector' && (
            <TaskPackagesPage
              tasks={tasks}
              dataSource={result?.data_source ?? null}
              selectedId={selectedTaskId}
              onSelect={setSelectedTaskId}
              onGoToBatch={() => go('batch')}
              onOpenNav={openNav}
            />
          )}
          {section === 'repository' && <RepositoryPage config={batch.config} repoName={repoName} onOpenNav={openNav} />}
          {section === 'tests' && <PipelineTestsPage onOpenNav={openNav} />}
          {section === 'source' && <SourceCodePage initialPath={null} onOpenNav={openNav} />}
        </div>
      </main>
    </div>
  );
}
