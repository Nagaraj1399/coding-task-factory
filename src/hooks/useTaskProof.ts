import { useMemo } from 'react';
import type { TaskOutcome } from '../types/factory';

/** Summarises the evidence for one task: rewards, verdicts, test counts, lint and mutation. */
export function useTaskProof(task: TaskOutcome | null) {
  return useMemo(() => {
    if (!task) return null;
    const report = task.validation_report;
    return {
      before: task.nop_reward,
      after: task.oracle_reward,
      verdict: report.verdict,
      featureTests: task.feature_tests_count,
      regressionTests: task.regression_tests_count,
      mutation: task.mutation_score && task.mutation_score.total > 0 ? task.mutation_score : null,
      lint: report.harbor_lint ?? null,
    };
  }, [task]);
}
