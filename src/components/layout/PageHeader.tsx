import type { ReactNode } from 'react';
import { Menu } from 'lucide-react';

export interface PageHeaderProps {
  readonly title: string;
  readonly badge?: ReactNode;
  readonly actions?: ReactNode;
  readonly onOpenNav: () => void;
}

/** Page title row: wide Archivo title, an optional status chip, and page-level controls. */
export function PageHeader({ title, badge, actions, onOpenNav }: Readonly<PageHeaderProps>) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-md">
      <div className="flex items-center gap-md min-w-0">
        <button
          type="button"
          onClick={onOpenNav}
          aria-label="Open navigation"
          className="lg:hidden p-xs -ml-xs rounded-sm text-on-surface-variant hover:text-on-surface"
        >
          <Menu className="size-[20px]" />
        </button>
        <h1 className="text-headline-md text-on-background stretch-widest">{title}</h1>
        {badge}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-sm">{actions}</div>}
    </header>
  );
}
