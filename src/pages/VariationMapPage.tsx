import type { BatchResult, TaskOutcome } from '../types/factory';
import { INSPECTOR_COPY, VARIATION_COPY } from '../data/uiCopy';
import { useVariationMatrix } from '../hooks/useVariationMatrix';
import { PageHeader } from '../components/layout/PageHeader';
import { DataSourceChip } from '../components/ui/DataSourceChip';
import { EmptyState } from '../components/ui/EmptyState';
import { CoverageMatrix } from '../components/variation/CoverageMatrix';
import { VariationBreakdown } from '../components/variation/VariationBreakdown';

export interface VariationMapPageProps {
  readonly batch: BatchResult | null;
  readonly onInspect: (task: TaskOutcome) => void;
  readonly onGoToBatch: () => void;
  readonly onOpenNav: () => void;
}

/** Shows the five tasks spread across different parts of click. */
export function VariationMapPage({ batch, onInspect, onGoToBatch, onOpenNav }: Readonly<VariationMapPageProps>) {
  const tasks = batch?.tasks ?? [];
  const matrix = useVariationMatrix(tasks);
  return (
    <div className="flex flex-col gap-xl">
      <PageHeader title={VARIATION_COPY.title} onOpenNav={onOpenNav} badge={<DataSourceChip source={batch?.data_source} />} />
      {tasks.length === 0 ? (
        <EmptyState title={VARIATION_COPY.emptyTitle} body={VARIATION_COPY.emptyBody} actionLabel={INSPECTOR_COPY.goToBatch} onAction={onGoToBatch} />
      ) : (
        <>
          <p className="text-body-base text-on-surface-variant max-w-[72ch] -mt-md">{VARIATION_COPY.intro}</p>
          <CoverageMatrix
            tasks={tasks}
            areas={matrix.areas}
            onInspect={onInspect}
            summary={`${VARIATION_COPY.areasCovered(matrix.covered, matrix.areas.length)}, ${VARIATION_COPY.distinctAxes(matrix.distinctAxes, tasks.length)}`}
          />
          <VariationBreakdown tasks={tasks} onInspect={onInspect} />
        </>
      )}
    </div>
  );
}
