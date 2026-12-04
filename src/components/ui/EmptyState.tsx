import { Button } from './Button';

export interface EmptyStateProps {
  readonly title: string;
  readonly body: string;
  readonly actionLabel: string;
  readonly onAction: () => void;
}

/** Invitation to act when a view has nothing to show yet. */
export function EmptyState({ title, body, actionLabel, onAction }: Readonly<EmptyStateProps>) {
  return (
    <div className="bg-surface-container-lowest border border-dashed border-outline rounded-md px-lg py-2xl flex flex-col items-center text-center gap-md">
      <h2 className="text-title-sm text-on-surface">{title}</h2>
      <p className="text-body-base text-on-surface-variant max-w-[52ch]">{body}</p>
      <Button onClick={onAction}>{actionLabel}</Button>
    </div>
  );
}
