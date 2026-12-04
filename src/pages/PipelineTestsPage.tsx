import { TESTS_COPY } from '../data/uiCopy';
import { usePythonTests, type TestMode } from '../hooks/usePythonTests';
import { useFaultDrills } from '../hooks/useFaultDrills';
import { useEvidence } from '../hooks/useEvidence';
import { PageHeader } from '../components/layout/PageHeader';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Button } from '../components/ui/Button';
import { Notice } from '../components/ui/Notice';
import { TestSummary } from '../components/tests/TestSummary';
import { TestMatrix } from '../components/tests/TestMatrix';
import { FaultDrills } from '../components/tests/FaultDrills';
import { EvidenceFiles } from '../components/tests/EvidenceFiles';

export interface PipelineTestsPageProps {
  readonly onOpenNav: () => void;
}

/** The factory's own test suite and fault drills. */
export function PipelineTestsPage({ onOpenNav }: Readonly<PipelineTestsPageProps>) {
  const tests = usePythonTests();
  const drills = useFaultDrills();
  const evidence = useEvidence();
  return (
    <div className="flex flex-col gap-xl">
      <PageHeader
        title={TESTS_COPY.title}
        onOpenNav={onOpenNav}
        actions={
          <>
            <SegmentedControl<TestMode>
              label={TESTS_COPY.modeLabel}
              value={tests.mode}
              onChange={tests.changeMode}
              options={TESTS_COPY.modes}
            />
            <Button onClick={() => void tests.rerun()} disabled={tests.running}>
              {tests.running ? TESTS_COPY.running : TESTS_COPY.runTests}
            </Button>
          </>
        }
      />
      {tests.error && <Notice title={TESTS_COPY.title} message={tests.error} />}
      <EvidenceFiles
        data={evidence.data}
        selected={evidence.selected}
        onSelect={evidence.setSelectedPath}
        onReload={() => void evidence.reload()}
        loading={evidence.loading}
        error={evidence.error}
      />
      {tests.run && <TestSummary run={tests.run} />}
      {tests.groups.length > 0 && <TestMatrix groups={tests.groups} />}
      <FaultDrills drills={drills.drills} running={drills.running} error={drills.error} onRun={() => void drills.runDrills()} />
    </div>
  );
}
