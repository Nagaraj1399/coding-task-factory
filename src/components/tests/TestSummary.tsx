import type { PythonTestSuiteRun } from '../../types/factory';
import { TESTS_COPY } from '../../data/uiCopy';

export interface TestSummaryProps {
  readonly run: PythonTestSuiteRun;
}

/** Totals for the latest pipeline test run. */
export function TestSummary({ run }: Readonly<TestSummaryProps>) {
  const s = run.summary;
  const stats = [
    { label: TESTS_COPY.passed, value: s.passed.toLocaleString(), tone: s.passed > 0 ? 'text-success' : 'text-on-surface' },
    { label: TESTS_COPY.failed, value: s.failed.toLocaleString(), tone: s.failed > 0 ? 'text-error' : 'text-on-surface' },
    { label: TESTS_COPY.skipped, value: s.skipped.toLocaleString(), tone: 'text-on-surface', hint: s.skipped > 0 ? TESTS_COPY.skippedHint : undefined },
    { label: TESTS_COPY.duration, value: `${(s.duration_ms / 1000).toFixed(1)} s`, tone: 'text-on-surface' },
  ];
  return (
    <section aria-label="Test summary" className="flex flex-col gap-sm">
      <dl className="grid grid-cols-2 lg:grid-cols-4 bg-surface-container-lowest border border-outline-variant rounded-md divide-x divide-outline-variant max-lg:[&>*:nth-child(3)]:border-l-0 max-lg:[&>*:nth-child(n+3)]:border-t max-lg:[&>*:nth-child(n+3)]:border-outline-variant">
        {stats.map((st) => (
          <div key={st.label} className="p-lg flex flex-col gap-xs">
            <dt className="text-body-sm text-on-surface-variant">{st.label}</dt>
            <dd className={`text-headline-md stretch-wide tabular-nums ${st.tone}`}>{st.value}</dd>
            {st.hint && <dd className="text-body-sm text-on-surface-variant">{st.hint}</dd>}
          </div>
        ))}
      </dl>
      <p className="text-body-sm text-on-surface-variant">{TESTS_COPY.environment(run.has_docker, run.has_groq_key)}</p>
    </section>
  );
}
