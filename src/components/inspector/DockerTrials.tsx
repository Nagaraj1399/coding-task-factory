import type { TrialResult } from '../../types/factory';
import { INSPECTOR_COPY } from '../../data/uiCopy';
import { rewardTone } from '../../lib/reward';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { CodeBlock } from '../ui/CodeBlock';

export interface DockerTrialsProps {
  readonly image: string;
  readonly oracle: TrialResult;
  readonly baseline: TrialResult;
}

function TrialBlock({ title, trial }: Readonly<{ title: string; trial: TrialResult }>) {
  const tone = rewardTone(trial.reward);
  return (
    <div className="border border-outline-variant rounded-xs p-md flex flex-col gap-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-x-md gap-y-xs text-body-sm">
        <span className="font-semibold text-on-surface">{title}</span>
        <span className={`font-semibold tabular-nums ${tone}`}>
          {INSPECTOR_COPY.trialResult(trial.reward, trial.passed_tests, trial.failed_tests)}
        </span>
      </div>
      <CodeBlock code={trial.full_output} wrap maxHeight="sm" />
    </div>
  );
}

/** The two isolated Docker runs: reference applied, and untouched commit. */
export function DockerTrials({ image, oracle, baseline }: Readonly<DockerTrialsProps>) {
  return (
    <Sheet labelledBy="trials-title">
      <SheetHeader
        id="trials-title"
        title={INSPECTOR_COPY.dockerTrials}
        meta={<span className="font-code text-code">{image}</span>}
      />
      <TrialBlock title={INSPECTOR_COPY.oracleTrial} trial={oracle} />
      <TrialBlock title={INSPECTOR_COPY.baselineTrial} trial={baseline} />
    </Sheet>
  );
}
