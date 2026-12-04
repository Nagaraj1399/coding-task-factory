import { STATIONS, STATION_COUNTS, BATCH_COPY } from '../../data/uiCopy';
import type { LineStats } from '../../hooks/useLineStats';

export interface ProductionLineProps {
  readonly stats: LineStats | null;
  readonly running: boolean;
}

/** Signature band: every pipeline station with its live output count. */
export function ProductionLine({ stats, running }: Readonly<ProductionLineProps>) {
  return (
    <section
      aria-label={BATCH_COPY.productionLineLabel}
      aria-busy={running}
      className="bg-inverse-surface text-inverse-on-surface rounded-xs overflow-x-auto"
    >
      <div className="min-w-[960px] px-lg pt-lg pb-md flex flex-col gap-md">
        <ol className="grid grid-cols-8">
          {STATIONS.map((station, i) => {
            const counts: { main: string; sub?: string } | null =
              stats && !running ? STATION_COUNTS[station.id](stats) : null;
            const isLast = i === STATIONS.length - 1;
            return (
              <li key={station.id} className="relative flex flex-col gap-sm pr-md">
                <span className="flex items-center" aria-hidden="true">
                  <span className={`size-[10px] shrink-0 rounded-[1px] ${counts ? 'bg-primary' : 'bg-inverse-line'}`} />
                  {!isLast && <span className="h-px flex-1 bg-inverse-line" />}
                </span>
                <span className="text-station-label stretch-wider">{station.name}</span>
                <span className="flex flex-col gap-[2px] text-body-sm tabular-nums">
                  <span className={counts ? 'text-primary font-semibold' : 'text-inverse-muted'}>
                    {counts ? counts.main : BATCH_COPY.idleCount}
                  </span>
                  {counts?.sub && <span className="text-inverse-muted">{counts.sub}</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="hazard-track" data-running={running} aria-hidden="true" />
      </div>
    </section>
  );
}
