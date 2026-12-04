import type { DataSourceKind, TaskOutcome } from '../types/factory';
import { INSPECTOR_COPY } from '../data/uiCopy';
import { PageHeader } from '../components/layout/PageHeader';
import { DataSourceChip } from '../components/ui/DataSourceChip';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { EmptyState } from '../components/ui/EmptyState';
import { InspectionSheet } from '../components/inspector/InspectionSheet';
import { SolverTimeline } from '../components/inspector/SolverTimeline';
import { DockerTrials } from '../components/inspector/DockerTrials';
import { TaskFileBrowser } from '../components/inspector/TaskFileBrowser';

function shortLabel(featureId: string): string {
  const words = featureId.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export interface TaskPackagesPageProps {
  readonly tasks: ReadonlyArray<TaskOutcome>;
  readonly dataSource: DataSourceKind | null;
  readonly selectedId: string | null;
  readonly onSelect: (featureId: string) => void;
  readonly onGoToBatch: () => void;
  readonly onOpenNav: () => void;
}

/** Inspection view: the proof for one task, then its Harbor files. */
export function TaskPackagesPage({ tasks, dataSource, selectedId, onSelect, onGoToBatch, onOpenNav }: Readonly<TaskPackagesPageProps>) {
  const task = tasks.find((t) => t.feature_id === selectedId) ?? tasks[0] ?? null;
  return (
    <div className="flex flex-col gap-xl">
      <PageHeader
        title={INSPECTOR_COPY.title}
        onOpenNav={onOpenNav}
        badge={task && <DataSourceChip source={dataSource} />}
      />
      {!task ? (
        <EmptyState
          title={INSPECTOR_COPY.emptyTitle}
          body={INSPECTOR_COPY.emptyBody}
          actionLabel={INSPECTOR_COPY.goToBatch}
          onAction={onGoToBatch}
        />
      ) : (
        <>
          <SegmentedControl
            label={INSPECTOR_COPY.taskSelector}
            value={task.feature_id}
            onChange={onSelect}
            options={tasks.map((t) => ({ id: t.feature_id, label: shortLabel(t.feature_id) }))}
          />
          <InspectionSheet task={task} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-lg items-start">
            <SolverTimeline traces={task.reference_attempt.traces} />
            <DockerTrials
              image={task.validation_report.docker_image}
              oracle={task.validation_report.oracle_trial}
              baseline={task.validation_report.baseline_trial}
            />
          </div>
          <TaskFileBrowser task={task} />
        </>
      )}
    </div>
  );
}
