import type { IdeationEvent } from '../../types/factory';
import { BATCH_COPY, STATUS_LABELS } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { StatusChip } from '../ui/StatusChip';

export interface VariationGuardLogProps {
  readonly events: ReadonlyArray<IdeationEvent>;
}

/** Every ideation attempt and whether the variation guard let it through. */
export function VariationGuardLog({ events }: Readonly<VariationGuardLogProps>) {
  const accepted = events.filter((e) => e.accepted).length;
  return (
    <Sheet labelledBy="guard-title">
      <SheetHeader
        id="guard-title"
        title={BATCH_COPY.variationGuard}
        meta={BATCH_COPY.variationSummary(events.length, accepted, events.length - accepted)}
      />
      <ol className="divide-y divide-outline-variant border-t border-outline-variant text-body-sm">
        {events.map((ev, i) => (
          <li
            key={`${ev.slot}-${ev.attempt}-${i}`}
            className="py-sm grid grid-cols-1 md:grid-cols-[140px_minmax(0,1.2fr)_110px_minmax(0,2fr)] items-center gap-x-md gap-y-xs"
          >
            <span className="text-on-surface-variant tabular-nums">{BATCH_COPY.slotTry(ev.slot, ev.attempt)}</span>
            <span className="font-code text-code text-on-surface break-all">{ev.proposed_axis}</span>
            <span>
              <StatusChip
                tone={ev.accepted ? 'success' : 'warning'}
                label={ev.accepted ? STATUS_LABELS.accepted : STATUS_LABELS.rejected}
              />
            </span>
            <span className="text-on-surface-variant">{ev.reason}</span>
          </li>
        ))}
      </ol>
    </Sheet>
  );
}
