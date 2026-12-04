import type { TaskOutcome } from '../../types/factory';
import { BATCH_COPY, VARIATION_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { RewardStrip } from '../ui/RewardStrip';

export interface VariationBreakdownProps {
  readonly tasks: ReadonlyArray<TaskOutcome>;
  readonly onInspect: (task: TaskOutcome) => void;
}

/** One row per task: where it works in click, and the evidence behind it. */
export function VariationBreakdown({ tasks, onInspect }: Readonly<VariationBreakdownProps>) {
  return (
    <Sheet labelledBy="breakdown-title">
      <SheetHeader id="breakdown-title" title={VARIATION_COPY.breakdown} />
      <ol className="divide-y divide-outline-variant border-t border-outline-variant">
        {tasks.map((t) => (
          <li key={t.feature_id} className="py-md grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] gap-x-lg gap-y-sm items-start">
            <div className="flex flex-col gap-xs min-w-0">
              <button type="button" onClick={() => onInspect(t)} className="text-title-sm text-on-surface text-left hover:underline underline-offset-2">
                {t.title}
              </button>
              <span className="font-code text-code text-on-surface-variant break-all">{t.varies_axis}</span>
            </div>
            <dl className="flex flex-col gap-xs text-body-sm min-w-0">
              <div className="flex gap-sm">
                <dt className="text-on-surface-variant shrink-0">{VARIATION_COPY.columns.area}</dt>
                <dd className="text-on-surface font-semibold">{t.click_area || VARIATION_COPY.unassigned}</dd>
              </div>
              <div className="flex gap-sm min-w-0">
                <dt className="text-on-surface-variant shrink-0">{VARIATION_COPY.columns.modules}</dt>
                <dd className="font-code text-code text-on-surface break-all">{t.touched_modules.join(', ') || '—'}</dd>
              </div>
            </dl>
            <div className="flex flex-col gap-xs text-body-sm lg:items-end">
              <RewardStrip before={t.nop_reward} after={t.oracle_reward} beforeLabel={BATCH_COPY.before} afterLabel={BATCH_COPY.after} />
              <span className="text-on-surface-variant tabular-nums">
                {t.feature_tests_count} / {t.regression_tests_count.toLocaleString()} {VARIATION_COPY.columns.tests.toLowerCase()}
              </span>
              {t.mutation_score && t.mutation_score.total > 0 && (
                <span className="text-on-surface-variant tabular-nums">{BATCH_COPY.mutation(t.mutation_score.caught, t.mutation_score.total)}</span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}
