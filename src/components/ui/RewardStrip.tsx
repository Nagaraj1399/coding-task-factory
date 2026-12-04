import { ArrowRight } from 'lucide-react';
import { formatReward, rewardTone } from '../../lib/reward';

export interface RewardStripProps {
  readonly before: number | null;
  readonly after: number | null;
  readonly beforeLabel: string;
  readonly afterLabel: string;
}


/** Compact before/after reward pair used in task rows. */
export function RewardStrip({ before, after, beforeLabel, afterLabel }: Readonly<RewardStripProps>) {
  return (
    <span className="inline-flex items-center gap-sm text-body-sm tabular-nums whitespace-nowrap">
      <span className="text-on-surface-variant">{beforeLabel}</span>
      <span className={`font-semibold ${rewardTone(before)}`}>{formatReward(before)}</span>
      <ArrowRight className="size-[14px] text-outline" aria-hidden="true" />
      <span className="text-on-surface-variant">{afterLabel}</span>
      <span className={`font-semibold ${rewardTone(after)}`}>{formatReward(after)}</span>
    </span>
  );
}
