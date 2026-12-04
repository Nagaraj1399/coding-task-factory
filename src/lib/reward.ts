/** Reward helpers. A null reward means the environment crashed before scoring. */
export function formatReward(reward: number | null): string {
  return reward === null || Number.isNaN(reward) ? 'none' : reward.toFixed(1);
}

export function rewardTone(reward: number | null): string {
  if (reward === null || Number.isNaN(reward)) return 'text-warning';
  if (reward >= 1) return 'text-success';
  if (reward <= 0) return 'text-error';
  return 'text-warning';
}
