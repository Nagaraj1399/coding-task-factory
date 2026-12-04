export interface FileListProps {
  readonly label: string;
  readonly paths: ReadonlyArray<string>;
  readonly selected: string | null;
  readonly onSelect: (path: string) => void;
  readonly display?: (path: string) => string;
}

/** A quiet list of file paths; the active one gets a white fill and an ink rule. */
export function FileList({ label, paths, selected, onSelect, display = (p) => p }: Readonly<FileListProps>) {
  return (
    <ul aria-label={label} className="flex flex-col font-code text-code">
      {paths.map((path) => {
        const active = path === selected;
        return (
          <li key={path}>
            <button
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => onSelect(path)}
              className={`w-full text-left px-sm py-[6px] border-l-[3px] break-all transition-colors ${
                active
                  ? 'bg-surface-container-lowest border-secondary text-on-surface font-semibold'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              }`}
            >
              {display(path)}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
