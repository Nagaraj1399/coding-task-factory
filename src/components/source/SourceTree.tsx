import type { SourceFile } from '../../hooks/useSourceFiles';
import { SOURCE_COPY } from '../../data/uiCopy';
import { FileList } from '../ui/FileList';

export interface SourceTreeProps {
  readonly grouped: ReadonlyArray<{ group: string; files: ReadonlyArray<SourceFile> }>;
  readonly selected: string | null;
  readonly onSelect: (path: string) => void;
}

/** Pipeline source files grouped by role. */
export function SourceTree({ grouped, selected, onSelect }: Readonly<SourceTreeProps>) {
  return (
    <nav
      aria-label={SOURCE_COPY.title}
      className="bg-surface-container-lowest border border-outline-variant rounded-md py-md flex flex-col gap-md lg:sticky lg:top-lg lg:max-h-[calc(100vh-48px)] lg:overflow-y-auto"
    >
      {grouped.map((g, i) => (
        <div key={g.group} className={`flex flex-col gap-xs ${i > 0 ? 'pt-md border-t border-outline-variant' : ''}`}>
          <span className="px-md text-body-sm font-semibold text-on-surface-variant">{g.group}</span>
          <FileList
            label={g.group}
            paths={g.files.map((f) => f.path)}
            selected={selected}
            onSelect={onSelect}
            display={(p) => p.split('/').pop() ?? p}
          />
        </div>
      ))}
    </nav>
  );
}
