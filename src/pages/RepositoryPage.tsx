import type { PipelineConfig } from '../types/factory';
import { REPOSITORY_COPY } from '../data/uiCopy';
import { CLICK_REPO_SUMMARY } from '../data/sampleRepo';
import { PageHeader } from '../components/layout/PageHeader';
import { RepoHeader } from '../components/repository/RepoHeader';
import { AdapterRegistry } from '../components/repository/AdapterRegistry';
import { CoveredAreas } from '../components/repository/CoveredAreas';
import { ModuleExplorer } from '../components/repository/ModuleExplorer';
import { PipelineFlow } from '../components/repository/PipelineFlow';

export interface RepositoryPageProps {
  readonly config: PipelineConfig;
  readonly repoName: string;
  readonly onOpenNav: () => void;
}

/** What the factory reads, and proof it can switch repositories. */
export function RepositoryPage({ config, repoName, onOpenNav }: Readonly<RepositoryPageProps>) {
  return (
    <div className="flex flex-col gap-xl">
      <PageHeader title={REPOSITORY_COPY.title} onOpenNav={onOpenNav} />
      <RepoHeader repoName={repoName} commit={config.base_commit} packageDir={config.package_dir} license={config.license} />
      <PipelineFlow />
      <AdapterRegistry activeAdapter={config.adapter} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-lg items-start">
        <CoveredAreas areas={CLICK_REPO_SUMMARY.covered_feature_areas} />
        <ModuleExplorer modules={CLICK_REPO_SUMMARY.modules} packageDir={CLICK_REPO_SUMMARY.package_dir} />
      </div>
    </div>
  );
}
