import type { AttemptTrace } from '../../types/factory';
import { INSPECTOR_COPY, STATUS_LABELS } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { CodeBlock } from '../ui/CodeBlock';

export interface SolverTimelineProps {
  readonly traces: ReadonlyArray<AttemptTrace>;
}

/** Each attempt the reference solver made, newest last. */
export function SolverTimeline({ traces }: Readonly<SolverTimelineProps>) {
  return (
    <Sheet labelledBy="solver-title">
      <SheetHeader id="solver-title" title={INSPECTOR_COPY.solver} meta={INSPECTOR_COPY.attempts(traces.length)} />
      <ol className="flex flex-col gap-md">
        {traces.map((trace) => {
          const passed = trace.status === 'passed';
          return (
            <li key={trace.attempt} className={`border-l-2 pl-md flex flex-col gap-sm ${passed ? 'border-success' : 'border-error'}`}>
              <div className="flex flex-wrap items-center justify-between gap-md text-body-sm">
                <span className="font-semibold text-on-surface">{INSPECTOR_COPY.attempt(trace.attempt)}</span>
                <span className={`font-semibold tabular-nums ${passed ? 'text-success' : 'text-error'}`}>
                  {passed ? STATUS_LABELS.passed : STATUS_LABELS.failed}, {(trace.duration_ms / 1000).toFixed(2)} s
                </span>
              </div>
              <p className="text-body-sm text-on-surface-variant">{trace.summary}</p>
              <CodeBlock code={trace.pytest_output} wrap maxHeight="sm" />
            </li>
          );
        })}
      </ol>
    </Sheet>
  );
}
