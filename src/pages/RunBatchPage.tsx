import { FolderOpen, Play } from 'lucide-react';
import type { BatchResult, PipelineConfig, TaskOutcome } from '../types/factory';
import type { BatchRunOptions } from '../hooks/useBatchRun';
import { BATCH_COPY } from '../data/uiCopy';
import { useLineStats } from '../hooks/useLineStats';
import { useDownload } from '../hooks/useDownload';
import { PageHeader } from '../components/layout/PageHeader';
import { DataSourceChip } from '../components/ui/DataSourceChip';
import { Notice } from '../components/ui/Notice';
import { Button } from '../components/ui/Button';
import { Sheet } from '../components/ui/Sheet';
import { ProductionLine } from '../components/batch/ProductionLine';
import { WorkOrder } from '../components/batch/WorkOrder';
import { TaskOutput } from '../components/batch/TaskOutput';
import { VariationGuardLog } from '../components/batch/VariationGuardLog';
import { CommandBox } from '../components/batch/CommandBox';

export interface RunBatchPageProps {
  readonly config: PipelineConfig;
  readonly onChangeConfig: (next: PipelineConfig) => void;
  readonly options: BatchRunOptions;
  readonly onChangeOptions: (next: BatchRunOptions) => void;
  readonly onResetOptions: () => void;
  readonly batch: BatchResult | null;
  readonly searchedDirs: ReadonlyArray<string>;
  readonly loading: 'disk' | 'sample' | null;
  readonly errorMsg: string | null;
  readonly onRunSample: () => void;
  readonly onLoadDisk: () => void;
  readonly onInspect: (task: TaskOutcome) => void;
  readonly onOpenNav: () => void;
  readonly repoName: string;
}

/** Main screen: the production line, the work order, and what came out. */
export function RunBatchPage(props: Readonly<RunBatchPageProps>) {
  const { batch, loading, errorMsg, onInspect, onOpenNav, config } = props;
  const stats = useLineStats(batch);
  const download = useDownload();
  const command = `python pipeline/cli.py generate --adapter ${config.adapter} --repo ${config.repo_root} --count ${config.task_count} --out ${config.out_dir} --base-commit ${config.base_commit}`;

  return (
    <div className="flex flex-col gap-xl">
      <PageHeader title={BATCH_COPY.title} onOpenNav={onOpenNav} badge={<DataSourceChip source={batch?.data_source} />} />
      <ProductionLine stats={stats} running={loading === 'sample'} />
      {errorMsg && <Notice title={BATCH_COPY.haltedTitle} message={errorMsg} />}

      {!batch && loading === null && (
        <Sheet labelledBy="empty-title" className="gap-lg">
          <div className="flex flex-col gap-sm max-w-[72ch]">
            <h2 id="empty-title" className="text-headline-md text-on-surface stretch-wide">
              {BATCH_COPY.emptyTitle}
            </h2>
            <p className="text-body-base text-on-surface-variant">{BATCH_COPY.emptyBody([...props.searchedDirs])}</p>
          </div>
          <CommandBox command={command} />
          <div className="flex flex-wrap gap-sm">
            <Button variant="primary" onClick={props.onRunSample} icon={<Play className="size-[16px]" aria-hidden="true" />}>
              {BATCH_COPY.runSample}
            </Button>
            <Button onClick={props.onLoadDisk} icon={<FolderOpen className="size-[16px]" aria-hidden="true" />}>
              {BATCH_COPY.loadDisk}
            </Button>
          </div>
        </Sheet>
      )}

      {batch && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-start">
            <WorkOrder
              config={config}
              onChangeConfig={props.onChangeConfig}
              options={props.options}
              onChangeOptions={props.onChangeOptions}
              onResetOptions={props.onResetOptions}
              onRunSample={props.onRunSample}
              onLoadDisk={props.onLoadDisk}
              loading={loading}
              repoName={props.repoName}
            />
            <TaskOutput
              tasks={batch.tasks}
              onInspect={onInspect}
              hasResult
              sourcePath={batch.source_path ?? null}
              onDownload={() => download('tasks.jsonl', `${batch.tasks_jsonl}\n`, 'application/x-ndjson')}
            />
          </div>
          {batch.ideation_log?.length > 0 && <VariationGuardLog events={batch.ideation_log} />}
        </>
      )}
    </div>
  );
}
