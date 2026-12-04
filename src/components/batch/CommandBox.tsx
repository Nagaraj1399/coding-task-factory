import { Check, Copy } from 'lucide-react';
import { BATCH_COPY } from '../../data/uiCopy';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';

export interface CommandBoxProps {
  readonly command: string;
}

/** One-line terminal command with a copy button. */
export function CommandBox({ command }: Readonly<CommandBoxProps>) {
  const { copied, copy } = useCopyToClipboard();
  return (
    <div className="bg-code-surface text-on-code-surface rounded-xs p-sm pl-md flex items-center gap-sm">
      <code className="font-code text-code min-w-0 flex-1 break-words">{command}</code>
      <button
        type="button"
        onClick={() => void copy(command)}
        aria-label={copied ? BATCH_COPY.copied : BATCH_COPY.copyCommand}
        title={copied ? BATCH_COPY.copied : BATCH_COPY.copyCommand}
        className="shrink-0 inline-flex items-center justify-center size-[32px] rounded-sm text-inverse-muted hover:text-inverse-on-surface hover:bg-inverse-line"
      >
        {copied ? <Check className="size-[16px]" /> : <Copy className="size-[16px]" />}
      </button>
    </div>
  );
}
