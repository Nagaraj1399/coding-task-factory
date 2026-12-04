import { ADAPTER_ROWS, REPOSITORY_COPY, STATUS_LABELS } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { StatusChip, type ChipTone } from '../ui/StatusChip';

export interface AdapterRegistryProps {
  readonly activeAdapter: string;
}

const STATUS_TONE: Record<'active' | 'planned' | 'testOnly', ChipTone> = {
  active: 'success',
  planned: 'neutral',
  testOnly: 'neutral',
};

/** The repositories the factory can plug into, showing it is reusable. */
export function AdapterRegistry({ activeAdapter }: Readonly<AdapterRegistryProps>) {
  return (
    <Sheet labelledBy="adapters-title">
      <SheetHeader id="adapters-title" title={REPOSITORY_COPY.adapters} meta={REPOSITORY_COPY.adaptersCount(ADAPTER_ROWS.length)} />
      <ul className="divide-y divide-outline-variant border-y border-outline-variant text-body-sm">
        {ADAPTER_ROWS.map((row) => {
          const status = row.key === activeAdapter ? 'active' : row.status === 'active' ? 'planned' : row.status;
          return (
            <li key={row.key} className="py-sm flex flex-wrap items-center gap-x-md gap-y-xs">
              <span className="w-[160px] shrink-0 font-semibold text-on-surface">{row.key}</span>
              <span className="flex-1 min-w-[200px] font-code text-code text-on-surface-variant break-all">{row.implementation}</span>
              <StatusChip tone={STATUS_TONE[status]} label={STATUS_LABELS[status]} />
            </li>
          );
        })}
      </ul>
      <p className="text-body-sm text-on-surface-variant">{REPOSITORY_COPY.adaptersNote}</p>
    </Sheet>
  );
}
