import { Check, Copy, Download } from 'lucide-react';
import { SOURCE_COPY } from '../data/uiCopy';
import { useSourceFiles } from '../hooks/useSourceFiles';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';
import { useDownload } from '../hooks/useDownload';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Sheet } from '../components/ui/Sheet';
import { CodeBlock } from '../components/ui/CodeBlock';
import { SourceTree } from '../components/source/SourceTree';

export interface SourceCodePageProps {
  readonly initialPath: string | null;
  readonly onOpenNav: () => void;
}

/** Read the pipeline's Python source directly. */
export function SourceCodePage({ initialPath, onOpenNav }: Readonly<SourceCodePageProps>) {
  const { grouped, selected, setSelectedPath } = useSourceFiles(initialPath);
  const { copied, copy } = useCopyToClipboard();
  const download = useDownload();
  return (
    <div className="flex flex-col gap-xl">
      <PageHeader
        title={SOURCE_COPY.title}
        onOpenNav={onOpenNav}
        actions={
          selected && (
            <>
              <Button
                onClick={() => void copy(selected.code)}
                icon={copied ? <Check className="size-[16px]" aria-hidden="true" /> : <Copy className="size-[16px]" aria-hidden="true" />}
              >
                {copied ? SOURCE_COPY.copied : SOURCE_COPY.copy}
              </Button>
              <Button
                onClick={() => download(selected.path.split('/').pop() ?? 'file.txt', selected.code)}
                icon={<Download className="size-[16px]" aria-hidden="true" />}
              >
                {SOURCE_COPY.download}
              </Button>
            </>
          )
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(220px,1fr)_3fr] gap-lg items-start">
        <SourceTree grouped={grouped} selected={selected?.path ?? null} onSelect={setSelectedPath} />
        {selected && (
          <Sheet labelledBy="source-title">
            <header className="flex flex-col gap-xs">
              <h2 id="source-title" className="font-code text-code font-semibold text-on-surface break-all">
                {selected.path}
              </h2>
              <p className="text-body-sm text-on-surface-variant">{selected.description}</p>
            </header>
            <CodeBlock code={selected.code} lineNumbers maxHeight="lg" label={selected.path} />
          </Sheet>
        )}
      </div>
    </div>
  );
}
