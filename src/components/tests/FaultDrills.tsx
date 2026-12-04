import type { ResilienceScenarioResult } from '../../types/factory';
import { FAULT_DRILL_COPY, STATUS_LABELS, TESTS_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { Button } from '../ui/Button';
import { StatusChip } from '../ui/StatusChip';
import { Notice } from '../ui/Notice';

export interface FaultDrillsProps {
  readonly drills: ReadonlyArray<ResilienceScenarioResult> | null;
  readonly running: boolean;
  readonly error: string | null;
  readonly onRun: () => void;
}

/** Deliberate failures that prove the pipeline stops safely. */
export function FaultDrills({ drills, running, error, onRun }: Readonly<FaultDrillsProps>) {
  return (
    <Sheet labelledBy="drills-title">
      <SheetHeader
        id="drills-title"
        title={TESTS_COPY.drills}
        action={
          <Button onClick={onRun} disabled={running}>
            {running ? TESTS_COPY.runningDrills : TESTS_COPY.runDrills}
          </Button>
        }
      />
      {error && <Notice title={TESTS_COPY.drills} message={error} />}
      {!drills ? (
        <p className="py-md text-body-base text-on-surface-variant">{TESTS_COPY.drillsEmpty}</p>
      ) : (
        <ul className="divide-y divide-outline-variant border-t border-outline-variant text-body-sm">
          {drills.map((d) => {
            const copy = FAULT_DRILL_COPY[d.id];
            return (
              <li key={d.id} className="py-sm grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] items-start gap-x-md gap-y-xs">
                <span className="font-semibold text-on-surface">{copy?.name ?? d.title}</span>
                <span className="text-on-surface-variant col-span-2 md:col-span-1 row-start-2 md:row-start-auto">
                  {copy?.proves ?? d.details[0]}
                  <span className="block font-code text-code mt-xs break-words">{d.message}</span>
                </span>
                <span className="justify-self-end row-start-1 col-start-2 md:col-start-auto">
                  <StatusChip tone={d.passed ? 'success' : 'error'} label={d.passed ? STATUS_LABELS.passed : STATUS_LABELS.failed} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
