import { useCallback, useEffect, useMemo, useState } from 'react';
import type { PythonTestCaseResult, PythonTestSuiteRun } from '../types/factory';
import { TEST_FILE_MODULES } from '../data/uiCopy';

export type TestMode = 'not live and not docker' | 'docker' | 'live';

export interface TestModuleGroup {
  file: string;
  module: string;
  tests: PythonTestCaseResult[];
  passed: number;
  failed: number;
  skipped: number;
}

/** Runs the pipeline's own pytest suite through the server and groups results by file. */
export function usePythonTests() {
  const [mode, setMode] = useState<TestMode>('not live and not docker');
  const [run, setRun] = useState<PythonTestSuiteRun | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runTests = useCallback(async (nextMode: TestMode) => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/tests/run-python', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ marker: nextMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'The test run failed.');
      setRun(data as PythonTestSuiteRun);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't run the pipeline tests.");
    } finally {
      setRunning(false);
    }
  }, []);

  const changeMode = useCallback(
    (next: TestMode) => {
      setMode(next);
      void runTests(next);
    },
    [runTests]
  );

  useEffect(() => {
    void runTests('not live and not docker');
  }, [runTests]);

  const groups = useMemo<TestModuleGroup[]>(() => {
    if (!run) return [];
    const byFile = new Map<string, PythonTestCaseResult[]>();
    for (const t of run.tests) {
      byFile.set(t.file, [...(byFile.get(t.file) ?? []), t]);
    }
    return [...byFile.entries()].map(([file, tests]) => ({
      file,
      module: TEST_FILE_MODULES[file] ?? file.replace(/^test_|\.py$/g, ''),
      tests,
      passed: tests.filter((t) => t.status === 'PASSED').length,
      failed: tests.filter((t) => t.status === 'FAILED').length,
      skipped: tests.filter((t) => t.status === 'SKIPPED').length,
    }));
  }, [run]);

  return { mode, changeMode, rerun: () => runTests(mode), run, running, error, groups };
}
