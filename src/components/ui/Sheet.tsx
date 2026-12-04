import type { ReactNode } from 'react';

export interface SheetProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly as?: 'section' | 'div' | 'aside';
  readonly labelledBy?: string;
}

/** A white work surface placed on the concrete floor. */
export function Sheet({ children, className = '', as: Tag = 'section', labelledBy }: Readonly<SheetProps>) {
  return (
    <Tag
      aria-labelledby={labelledBy}
      className={`bg-surface-container-lowest border border-outline-variant rounded-md p-lg flex flex-col gap-md min-w-0 ${className}`}
    >
      {children}
    </Tag>
  );
}
