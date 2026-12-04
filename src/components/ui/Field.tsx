import type { InputHTMLAttributes } from 'react';

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly label: string;
  readonly mono?: boolean;
}

/** Labelled input; the label always stays visible above the field. */
export function Field({ label, mono = false, className = '', ...rest }: Readonly<FieldProps>) {
  return (
    <label className={`flex flex-col gap-xs min-w-0 ${className}`}>
      <span className="text-body-sm text-on-surface-variant font-semibold">{label}</span>
      <input
        className={`w-full h-[40px] px-3 rounded-sm bg-surface-container-lowest border border-outline text-on-surface focus:outline-2 focus:outline-secondary focus:outline-offset-0 ${
          mono ? 'font-code text-code' : 'text-body-base tabular-nums'
        }`}
        {...rest}
      />
    </label>
  );
}
