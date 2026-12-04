import { useCallback, useEffect, useState } from 'react';
import type { WorkspaceEvidenceResponse } from '../types/factory';

/** Lists evidence files (Harbor logs, rewards, lint, mutation reports) found on disk. */
export function useEvidence() {
  const [data, setData] = useState<WorkspaceEvidenceResponse | null>(null);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/evidence/list');
      const json: WorkspaceEvidenceResponse = await res.json();
      setData(json);
      setSelectedPath((prev) => prev ?? json.files[0]?.path ?? null);
    } catch {
      setError("Couldn't read the evidence folders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const selected = data?.files.find((f) => f.path === selectedPath) ?? data?.files[0] ?? null;
  return { data, selected, setSelectedPath, loading, error, reload };
}
