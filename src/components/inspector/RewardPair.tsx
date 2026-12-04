import { ArrowRight } from 'lucide-react';
import { formatReward, rewardTone } from '../../lib/reward';

export interface RewardPairProps {
  readonly before: number | null;
  readonly after: number | null;
  readonly beforeLabel: string;
  readonly afterLabel: string;
}


/** The proof, at the largest size on the page: reward before and after the change. */
export function RewardPair({ before, after, beforeLabel, afterLabel }: Readonly<RewardPairProps>) {
  return (
    <div className="flex flex-wrap items-end gap-x-xl gap-y-md">
      <div className="flex flex-col gap-xs">
        <span className="text-body-sm text-on-surface-variant font-semibold">{beforeLabel}</span>
        <span className={`text-reward-xl stretch-wide tabular-nums ${rewardTone(before)}`}>{formatReward(before)}</span>
      </div>
      <ArrowRight className="size-[28px] mb-[8px] text-outline" aria-hidden="true" />
      <div className="flex flex-col gap-xs">
        <span className="text-body-sm text-on-surface-variant font-semibold">{afterLabel}</span>
        <span className={`text-reward-xl stretch-wide tabular-nums ${rewardTone(after)}`}>{formatReward(after)}</span>
      </div>
    </div>
  );
}
