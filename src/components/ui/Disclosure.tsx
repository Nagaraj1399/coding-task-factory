import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export interface DisclosureProps {
  readonly summary: string;
  readonly children: ReactNode;
  readonly defaultOpen?: boolean;
}

/** Collapsible section built on <details>, closed by default. */
export function Disclosure({ summary, children, defaultOpen = false }: Readonly<DisclosureProps>) {
  return (
    <details open={defaultOpen} className="group py-sm">
      <summary className="cursor-pointer list-none flex items-center justify-between gap-sm text-body-sm font-semibold text-on-surface [&::-webkit-details-marker]:hidden">
        {summary}
        <ChevronDown className="size-[18px] text-on-surface-variant transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pt-md flex flex-col gap-md">{children}</div>
    </details>
  );
}
