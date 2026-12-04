import { Check } from 'lucide-react';
import type { TaskOutcome } from '../../types/factory';
import { VARIATION_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';

export interface CoverageMatrixProps {
  readonly tasks: ReadonlyArray<TaskOutcome>;
  readonly areas: ReadonlyArray<{ area: string; taskIds: string[]; modules: string[] }>;
  readonly summary: string;
  readonly onInspect: (task: TaskOutcome) => void;
}

function shortLabel(featureId: string) {
  const words = featureId.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Click areas down the side, tasks across the top; a filled cell marks where a task works. */
export function CoverageMatrix({ tasks, areas, summary, onInspect }: Readonly<CoverageMatrixProps>) {
  const cols = `minmax(200px,1.3fr) repeat(${tasks.length}, minmax(120px,1fr))`;
  return (
    <Sheet labelledBy="matrix-title">
      <SheetHeader id="matrix-title" title={VARIATION_COPY.matrix} meta={summary} />
      <div className="overflow-x-auto -mx-lg px-lg">
        <div role="table" aria-labelledby="matrix-title" className="min-w-[760px]">
          <div role="row" className="grid gap-x-sm border-b border-outline-variant pb-sm" style={{ gridTemplateColumns: cols }}>
            <span role="columnheader" className="text-body-sm font-semibold text-on-surface-variant self-end">
              {VARIATION_COPY.area}
            </span>
            {tasks.map((t, i) => (
              <button
                key={t.feature_id}
                role="columnheader"
                type="button"
                onClick={() => onInspect(t)}
                className="flex flex-col items-start gap-[2px] text-left hover:underline underline-offset-2"
              >
                <span className="text-body-sm text-on-surface-variant tabular-nums">{VARIATION_COPY.task(i + 1)}</span>
                <span className="text-body-sm font-semibold text-on-surface">{shortLabel(t.feature_id)}</span>
              </button>
            ))}
          </div>
          {areas.map((row) => (
            <div
              key={row.area}
              role="row"
              className="grid gap-x-sm items-center py-sm border-b border-outline-variant last:border-0"
              style={{ gridTemplateColumns: cols }}
            >
              <span role="rowheader" className="flex flex-col gap-[2px] min-w-0">
                <span className="text-body-sm font-semibold text-on-surface">{row.area}</span>
                <span className="font-code text-code text-on-surface-variant break-all">
                  {row.modules.length ? row.modules.join(', ') : VARIATION_COPY.unassigned}
                </span>
              </span>
              {tasks.map((t) => {
                const hit = row.taskIds.includes(t.feature_id);
                return (
                  <span role="cell" key={t.feature_id}>
                    {hit ? (
                      <button
                        type="button"
                        onClick={() => onInspect(t)}
                        className="w-full flex items-start gap-xs rounded-xs bg-secondary text-on-secondary px-sm py-[6px] text-left hover:bg-tertiary"
                      >
                        <Check className="size-[14px] mt-[3px] shrink-0" aria-hidden="true" />
                        <span className="font-code text-code break-all">{t.varies_axis}</span>
                      </button>
                    ) : (
                      <span className="block h-px w-md bg-outline-variant" aria-label="Not covered" />
                    )}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
