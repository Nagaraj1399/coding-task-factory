import { REPOSITORY_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';

export interface CoveredAreasProps {
  readonly areas: ReadonlyArray<string>;
}

/** Feature areas click already has, which the ideator must not reproduce. */
export function CoveredAreas({ areas }: Readonly<CoveredAreasProps>) {
  return (
    <Sheet labelledBy="covered-title">
      <SheetHeader id="covered-title" title={REPOSITORY_COPY.alreadyInClick(areas.length)} />
      <p className="text-body-sm text-on-surface-variant -mt-sm">{REPOSITORY_COPY.alreadyInClickHint}</p>
      <ul className="divide-y divide-outline-variant border-t border-outline-variant text-body-sm text-on-surface">
        {areas.map((area) => (
          <li key={area} className="py-[7px]">
            {area}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
