import { RefreshCw } from 'lucide-react';
import type { WorkspaceEvidenceResponse, EvidenceFileEntry } from '../../types/factory';
import { EVIDENCE_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { Button } from '../ui/Button';
import { CodeBlock } from '../ui/CodeBlock';
import { FileList } from '../ui/FileList';
import { Notice } from '../ui/Notice';

export interface EvidenceFilesProps {
  readonly data: WorkspaceEvidenceResponse | null;
  readonly selected: EvidenceFileEntry | null;
  readonly onSelect: (path: string) => void;
  readonly onReload: () => void;
  readonly loading: boolean;
  readonly error: string | null;
}

/** Real evidence read from disk: Harbor logs, rewards, lint and mutation reports. */
export function EvidenceFiles({ data, selected, onSelect, onReload, loading, error }: Readonly<EvidenceFilesProps>) {
  const files = data?.files ?? [];
  return (
    <Sheet labelledBy="evidence-title">
      <SheetHeader
        id="evidence-title"
        title={EVIDENCE_COPY.title}
        meta={EVIDENCE_COPY.meta(files.length)}
        action={
          <Button onClick={onReload} disabled={loading} icon={<RefreshCw className="size-[16px]" aria-hidden="true" />}>
            {EVIDENCE_COPY.reload}
          </Button>
        }
      />
      <p className="text-body-sm text-on-surface-variant -mt-sm">{EVIDENCE_COPY.intro}</p>
      {error && <Notice title={EVIDENCE_COPY.title} message={error} />}
      {files.length === 0 ? (
        <p className="py-md text-body-base text-on-surface-variant">{EVIDENCE_COPY.empty(data?.searched_dirs ?? [])}</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(220px,1fr)_3fr] gap-md items-start">
          <div className="bg-surface-container-low border border-outline-variant rounded-xs py-xs">
            <FileList
              label={EVIDENCE_COPY.title}
              paths={files.map((f) => f.path)}
              selected={selected?.path ?? null}
              onSelect={onSelect}
            />
          </div>
          {selected && (
            <div className="flex flex-col gap-sm min-w-0">
              <p className="text-body-sm text-on-surface-variant">
                {EVIDENCE_COPY.categories[selected.category] ?? selected.category}
                {selected.feature_id ? `, ${selected.feature_id}` : ''}
              </p>
              <CodeBlock code={selected.content} wrap={selected.path.endsWith('.md')} maxHeight="md" label={selected.path} />
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
