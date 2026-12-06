import { CircleCheck, CircleMinus, CircleX } from 'lucide-react';
import type { TestModuleGroup } from '../../hooks/usePythonTests';
import { STATUS_LABELS, TESTS_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { StatusChip } from '../ui/StatusChip';

export interface TestMatrixProps {
  readonly groups: ReadonlyArray<TestModuleGroup>;
}

function readable(name: string) {
  return name.replace(/^test_/, '').replace(/_/g, ' ');
}

/** Pipeline tests grouped by module; each row expands to its test names. */
export function TestMatrix({ groups }: Readonly<TestMatrixProps>) {
  return (
    <Sheet labelledBy="matrix-title">
      <SheetHeader id="matrix-title" title={TESTS_COPY.matrix} meta={TESTS_COPY.modules(groups.length)} />
      <div className="hidden md:grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_80px_130px] gap-md px-sm pb-sm border-b border-outline-variant text-body-sm font-semibold text-on-surface-variant">
        <span>{TESTS_COPY.columns.module}</span>
        <span>{TESTS_COPY.columns.file}</span>
        <span>{TESTS_COPY.columns.tests}</span>
        <span className="text-right">{TESTS_COPY.columns.result}</span>
      </div>
      <ul className="divide-y divide-outline-variant -mt-md">
        {groups.map((g) => {
          const tone = g.failed > 0 ? 'error' : g.passed === 0 ? 'neutral' : 'success';
          const label = g.failed > 0 ? STATUS_LABELS.failed : g.passed === 0 ? STATUS_LABELS.skipped : STATUS_LABELS.passed;
          return (
            <li key={g.file}>
              <details className="group">
                <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_80px_130px] items-center gap-md px-sm py-sm text-body-sm hover:bg-surface-container-low group-open:bg-surface-container-low">
                  <span className="font-semibold text-on-surface">{g.module}</span>
                  <span className="hidden md:block font-code text-code text-on-surface-variant break-all">{g.file}</span>
                  <span className="hidden md:block tabular-nums text-on-surface">{g.tests.length}</span>
                  <span className="justify-self-end">
                    <StatusChip tone={tone} label={label} />
                  </span>
                </summary>
                <ul className="px-sm pb-md pt-xs ml-sm border-l-2 border-outline-variant pl-md flex flex-col gap-xs bg-surface-container-low">
                  {g.tests.map((t) => (
                    <li key={t.name} className="flex items-start gap-sm text-body-sm text-on-surface">
                      {t.status === 'PASSED' ? (
                        <CircleCheck className="size-[16px] mt-[2px] shrink-0 text-success" aria-label={STATUS_LABELS.passed} />
                      ) : t.status === 'FAILED' ? (
                        <CircleX className="size-[16px] mt-[2px] shrink-0 text-error" aria-label={STATUS_LABELS.failed} />
                      ) : (
                        <CircleMinus className="size-[16px] mt-[2px] shrink-0 text-on-surface-variant" aria-label={STATUS_LABELS.skipped} />
                      )}
                      <span className="min-w-0">
                        {readable(t.name)}
                        {t.detail && <span className="block text-on-surface-variant">{t.detail}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
