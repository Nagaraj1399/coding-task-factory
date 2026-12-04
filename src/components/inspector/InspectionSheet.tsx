import type { TaskOutcome } from '../../types/factory';
import { BATCH_COPY, INSPECTOR_COPY, STATUS_LABELS } from '../../data/uiCopy';
import { useTaskProof } from '../../hooks/useTaskProof';
import { Sheet } from '../ui/Sheet';
import { StatusChip } from '../ui/StatusChip';
import { RewardPair } from './RewardPair';
import { VerdictList } from './VerdictList';

/** Share of broken solutions the feature tests must catch to count as a pass. */
const MUTATION_PASS_RATIO = 0.8;

export interface InspectionSheetProps {
  readonly task: TaskOutcome;
}

/** Evidence that one task is valid: rewards, verdicts and test counts. */
export function InspectionSheet({ task }: Readonly<InspectionSheetProps>) {
  const proof = useTaskProof(task);
  if (!proof) return null;
  return (
    <Sheet labelledBy="inspection-title" className="gap-lg">
      <header className="flex flex-col gap-xs pb-md border-b border-outline-variant">
        <div className="flex flex-wrap items-center gap-md">
          <h2 id="inspection-title" className="text-headline-md text-on-surface stretch-wide">
            {task.title}
          </h2>
          <StatusChip
            tone={task.verified ? 'success' : 'error'}
            label={task.verified ? STATUS_LABELS.verified : STATUS_LABELS.unverified}
          />
        </div>
        <span className="font-code text-code text-on-surface-variant break-all">{task.task_dir}</span>
        {(task.click_area || task.touched_modules.length > 0) && (
          <dl className="flex flex-wrap gap-x-lg gap-y-xs pt-xs text-body-sm">
            {task.click_area && (
              <div className="flex gap-sm">
                <dt className="text-on-surface-variant">{INSPECTOR_COPY.clickArea}</dt>
                <dd className="text-on-surface font-semibold">{task.click_area}</dd>
              </div>
            )}
            {task.touched_modules.length > 0 && (
              <div className="flex gap-sm min-w-0">
                <dt className="text-on-surface-variant">{INSPECTOR_COPY.modules}</dt>
                <dd className="font-code text-code text-on-surface break-all">{task.touched_modules.join(', ')}</dd>
              </div>
            )}
          </dl>
        )}
      </header>

      <div className="grid gap-lg lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
        <RewardPair
          before={proof.before}
          after={proof.after}
          beforeLabel={INSPECTOR_COPY.beforeLabel}
          afterLabel={INSPECTOR_COPY.afterLabel}
        />
        <div className="lg:pl-xl lg:border-l lg:border-outline-variant">
          <VerdictList
            items={[
              { label: INSPECTOR_COPY.verdicts.solvable, ok: proof.verdict.task_is_solvable },
              { label: INSPECTOR_COPY.verdicts.discriminates, ok: proof.verdict.feature_test_discriminates },
              { label: INSPECTOR_COPY.verdicts.regression(proof.regressionTests), ok: proof.verdict.regression_isolated },
              ...(proof.lint
                ? [{
                    label: proof.lint.passed ? INSPECTOR_COPY.lintClean : INSPECTOR_COPY.lintFindings(proof.lint.findings.length),
                    ok: proof.lint.passed,
                  }]
                : []),
              ...(proof.mutation
                ? [{
                    label: INSPECTOR_COPY.mutationVerdict(proof.mutation.caught, proof.mutation.total),
                    ok: proof.mutation.caught / proof.mutation.total >= MUTATION_PASS_RATIO,
                  }]
                : []),
            ]}
          />
        </div>
      </div>

      <p className="flex flex-wrap gap-x-lg gap-y-xs pt-md border-t border-outline-variant text-body-sm text-on-surface-variant tabular-nums">
        <span>{INSPECTOR_COPY.featureTests(proof.featureTests)}</span>
        <span>{INSPECTOR_COPY.regressionTests(proof.regressionTests)}</span>
        <span>{proof.mutation ? BATCH_COPY.mutation(proof.mutation.caught, proof.mutation.total) : INSPECTOR_COPY.noMutation}</span>
        {proof.mutation?.source && <span>{proof.mutation.source}</span>}
      </p>
    </Sheet>
  );
}
