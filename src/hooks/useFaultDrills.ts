import { useCallback, useState } from 'react';
import type { ResilienceScenarioResult } from '../types/factory';

/** Runs the server's fault drills and keeps their results. */
export function useFaultDrills() {
  const [drills, setDrills] = useState<ResilienceScenarioResult[] | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runDrills = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/resilience/run-all', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'The drills did not finish.');
      setDrills(data.checks as ResilienceScenarioResult[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't run the fault drills.");
    } finally {
      setRunning(false);
    }
  }, []);

  return { drills, running, error, runDrills };
}
