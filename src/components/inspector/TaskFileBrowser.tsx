import { Check, Copy } from 'lucide-react';
import type { TaskOutcome } from '../../types/factory';
import { INSPECTOR_COPY } from '../../data/uiCopy';
import { useTaskFiles } from '../../hooks/useTaskFiles';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { Button } from '../ui/Button';
import { CodeBlock } from '../ui/CodeBlock';
import { FileList } from '../ui/FileList';

export interface TaskFileBrowserProps {
  readonly task: TaskOutcome;
}

/** Browse the ten files of the Harbor task folder. */
export function TaskFileBrowser({ task }: Readonly<TaskFileBrowserProps>) {
  const { files, selected, setSelectedPath } = useTaskFiles(task);
  const { copied, copy } = useCopyToClipboard();
  return (
    <Sheet labelledBy="files-title">
      <SheetHeader
        id="files-title"
        title={INSPECTOR_COPY.fileBrowser(files.length)}
        action={
          <Button
            onClick={() => selected && void copy(selected.content)}
            icon={copied ? <Check className="size-[16px]" aria-hidden="true" /> : <Copy className="size-[16px]" aria-hidden="true" />}
          >
            {copied ? INSPECTOR_COPY.copied : INSPECTOR_COPY.copyFile}
          </Button>
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(220px,1fr)_3fr] gap-md items-start">
        <div className="bg-surface-container-low border border-outline-variant rounded-xs py-xs">
          <FileList
            label={INSPECTOR_COPY.fileBrowser(files.length)}
            paths={files.map((f) => f.path)}
            selected={selected?.path ?? null}
            onSelect={setSelectedPath}
          />
        </div>
        {selected && (
          <CodeBlock code={selected.content} wrap={selected.path.endsWith('.md')} maxHeight="md" label={selected.path} />
        )}
      </div>
    </Sheet>
  );
}
