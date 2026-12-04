import { CircleAlert, CircleCheck, CircleDashed, CircleMinus, FlaskConical } from 'lucide-react';

export type ChipTone = 'success' | 'error' | 'warning' | 'neutral' | 'sample';

export interface StatusChipProps {
  readonly tone: ChipTone;
  readonly label: string;
  readonly title?: string;
}

const TONES: Record<ChipTone, string> = {
  success: 'bg-success-container text-on-success-container',
  error: 'bg-error-container text-on-error-container',
  warning: 'bg-warning-container text-on-warning-container',
  neutral: 'bg-secondary-container text-on-secondary-container',
  sample: 'bg-secondary-container text-on-secondary-container',
};

const ICONS = {
  success: CircleCheck,
  error: CircleAlert,
  warning: CircleMinus,
  neutral: CircleDashed,
  sample: FlaskConical,
};

/** Pill status label; colour is always paired with an icon and a word. */
export function StatusChip({ tone, label, title }: Readonly<StatusChipProps>) {
  const Icon = ICONS[tone];
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-xs rounded-full px-[10px] py-[2px] text-body-sm font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      <Icon className="size-[14px] shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}
