import type { DataSourceKind } from '../../types/factory';
import { DATA_SOURCE } from '../../data/uiCopy';
import { StatusChip } from './StatusChip';

export interface DataSourceChipProps {
  readonly source: DataSourceKind | null | undefined;
}

/** Says whether the page shows real results from disk or the sample simulation. */
export function DataSourceChip({ source }: Readonly<DataSourceChipProps>) {
  if (!source) return null;
  const copy = DATA_SOURCE[source];
  return <StatusChip tone={source === 'real' ? 'success' : 'sample'} label={copy.label} title={copy.hint} />;
}
