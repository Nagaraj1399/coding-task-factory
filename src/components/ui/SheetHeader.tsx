import type { ReactNode } from 'react';

export interface SheetHeaderProps {
  readonly id?: string;
  readonly title: string;
  readonly meta?: ReactNode;
  readonly action?: ReactNode;
}

/** Title row for a sheet, with optional quiet metadata and one action. */
export function SheetHeader({ id, title, meta, action }: Readonly<SheetHeaderProps>) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-md">
      <div className="flex flex-wrap items-baseline gap-x-md gap-y-xs min-w-0">
        <h2 id={id} className="text-title-sm text-on-surface">
          {title}
        </h2>
        {meta && <span className="text-body-sm text-on-surface-variant tabular-nums">{meta}</span>}
      </div>
      {action}
    </header>
  );
}
