import { CircleCheck, CircleX } from 'lucide-react';

export interface VerdictListProps {
  readonly items: ReadonlyArray<{ label: string; ok: boolean }>;
}

/** Pass/fail checks, each with an icon and a sentence. */
export function VerdictList({ items }: Readonly<VerdictListProps>) {
  return (
    <ul className="flex flex-col gap-sm">
      {items.map((item) => (
        <li key={item.label} className="flex items-start gap-sm text-body-base text-on-surface">
          {item.ok ? (
            <CircleCheck className="size-[20px] shrink-0 text-success" aria-label="Passed" />
          ) : (
            <CircleX className="size-[20px] shrink-0 text-error" aria-label="Failed" />
          )}
          {item.label}
        </li>
      ))}
    </ul>
  );
}
