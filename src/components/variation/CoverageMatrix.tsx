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
  return (
    <Sheet labelledBy="matrix-title">
      <SheetHeader id="matrix-title" title={VARIATION_COPY.matrix} meta={summary} />
      <div className="overflow-x-auto -mx-lg px-lg">
        <table aria-labelledby="matrix-title" className="w-full min-w-[760px] border-collapse">
          <thead>
            <tr className="border-b border-outline-variant">
              <th
                scope="col"
                className="min-w-[200px] pb-sm pr-sm text-left align-bottom text-body-sm font-semibold text-on-surface-variant"
              >
                {VARIATION_COPY.area}
              </th>
              {tasks.map((t, i) => (
                <th key={t.feature_id} scope="col" className="min-w-[120px] pb-sm px-xs last:pr-0 text-left align-bottom font-normal">
                  <button
                    type="button"
                    onClick={() => onInspect(t)}
                    className="flex flex-col items-start gap-[2px] text-left hover:underline underline-offset-2"
                  >
                    <span className="text-body-sm text-on-surface-variant tabular-nums">{VARIATION_COPY.task(i + 1)}</span>
                    <span className="text-body-sm font-semibold text-on-surface">{shortLabel(t.feature_id)}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {areas.map((row) => (
              <tr key={row.area} className="border-b border-outline-variant last:border-0">
                <th scope="row" className="min-w-[200px] py-sm pr-sm text-left align-middle font-normal">
                  <span className="flex flex-col gap-[2px] min-w-0">
                    <span className="text-body-sm font-semibold text-on-surface">{row.area}</span>
                    <span className="font-code text-code text-on-surface-variant break-all">
                      {row.modules.length ? row.modules.join(', ') : VARIATION_COPY.unassigned}
                    </span>
                  </span>
                </th>
                {tasks.map((t) => {
                  const hit = row.taskIds.includes(t.feature_id);
                  return (
                    <td key={t.feature_id} className="min-w-[120px] py-sm px-xs last:pr-0 align-middle">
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
                        <>
                          <span className="block h-px w-md bg-outline-variant" aria-hidden="true" />
                          <span className="sr-only">Not covered</span>
                        </>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Sheet>
  );
}
