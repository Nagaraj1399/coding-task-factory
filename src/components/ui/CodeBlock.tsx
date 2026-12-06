export interface CodeBlockProps {
  readonly code: string;
  readonly wrap?: boolean;
  readonly lineNumbers?: boolean;
  readonly maxHeight?: 'sm' | 'md' | 'lg' | 'none';
  readonly label?: string;
}

const HEIGHTS = { sm: 'max-h-[160px]', md: 'max-h-[360px]', lg: 'max-h-[620px]', none: '' };

/** Ink code surface for literal machine output and file contents. */
export function CodeBlock({ code, wrap = false, lineNumbers = false, maxHeight = 'none', label }: Readonly<CodeBlockProps>) {
  const lines = code.replace(/\n$/, '').split('\n');
  return (
    <div
      role={label ? 'region' : undefined}
      aria-label={label}
      tabIndex={label ? 0 : undefined}
      className={`bg-code-surface text-on-code-surface rounded-xs font-code text-code overflow-auto ${HEIGHTS[maxHeight]}`}
    >
      {lineNumbers ? (
        <pre className="p-md grid grid-cols-[auto_1fr] gap-x-md">
          {lines.map((line, i) => (
            <span key={i} className="contents">
              <span className="text-code-muted text-right select-none tabular-nums">{i + 1}</span>
              <span className="whitespace-pre">{line || ' '}</span>
            </span>
          ))}
        </pre>
      ) : (
        <pre className={`p-md ${wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'}`}>{code}</pre>
      )}
    </div>
  );
}
