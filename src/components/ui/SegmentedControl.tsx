export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  readonly label: string;
  readonly options: ReadonlyArray<SegmentedOption<T>>;
  readonly value: T;
  readonly onChange: (next: T) => void;
  readonly mono?: boolean;
}

/** A row of mutually exclusive choices; the selected one is filled with ink. */
export function SegmentedControl<T extends string>({ label, options, value, onChange, mono = false }: Readonly<SegmentedControlProps<T>>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap items-center bg-surface-container-lowest border border-outline-variant rounded-sm p-[3px] gap-[2px]"
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.id)}
            className={`px-3 py-1.5 rounded-xs text-body-sm font-semibold whitespace-nowrap transition-colors ${mono ? 'font-code font-normal' : ''} ${
              active ? 'bg-secondary text-on-secondary' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
