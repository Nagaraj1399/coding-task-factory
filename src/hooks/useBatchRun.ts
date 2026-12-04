import { useCallback, useEffect, useState } from 'react';
import type { BatchResult, PipelineConfig, WorkspaceResultsResponse } from '../types/factory';
import { CLICK_BASE_COMMIT, CLICK_REPO_URL } from '../data/sampleRepo';

export interface BatchRunOptions {
  maxSolverAttempts: number;
  simulateDuplicateCollision: boolean;
  simulateOracleFailure: boolean;
  simulateDockerUnavailable: boolean;
}

export const DEFAULT_RUN_OPTIONS: BatchRunOptions = {
  maxSolverAttempts: 3,
  simulateDuplicateCollision: true,
  simulateOracleFailure: false,
  simulateDockerUnavailable: false,
};

export const DEFAULT_CONFIG: PipelineConfig = {
  repo_root: './click',
  package_dir: 'src/click',
  test_dir: 'tests',
  task_count: 5,
  model: 'openai/gpt-oss-120b',
  out_dir: 'tasks',
  max_ideation_retries: 3,
  adapter: 'click',
  repo_url: CLICK_REPO_URL,
  base_commit: CLICK_BASE_COMMIT,
  license: 'BSD-3-Clause',
  language: 'python',
  test_command: 'pytest',
};

/**
 * Owns the pipeline config and the loaded batch. Real results on disk load first;
 * the sample simulation only runs when asked.
 */
export function useBatchRun() {
  const [config, setConfig] = useState<PipelineConfig>(DEFAULT_CONFIG);
  const [options, setOptions] = useState<BatchRunOptions>(DEFAULT_RUN_OPTIONS);
  const [batchResult, setBatchResult] = useState<BatchResult | null>(null);
  const [searchedDirs, setSearchedDirs] = useState<string[]>([]);
  const [loading, setLoading] = useState<'disk' | 'sample' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDisk = useCallback(async (outDir?: string) => {
    setLoading('disk');
    setErrorMsg(null);
    try {
      const qs = outDir ? `?outDir=${encodeURIComponent(outDir)}` : '';
      const res = await fetch(`/api/workspace/results${qs}`);
      const data: WorkspaceResultsResponse = await res.json();
      setSearchedDirs(data.searched_dirs ?? []);
      if (data.found && data.result) {
        const result = data.result;
        setBatchResult(result);
        setConfig((prev) => ({
          ...prev,
          out_dir: data.source_dir ?? prev.out_dir,
          base_commit: result.commit_sha,
          task_count: result.tasks.length || prev.task_count,
        }));
      } else {
        setBatchResult(null);
      }
    } catch {
      setErrorMsg("Couldn't read task folders from disk. Check that the factory server is running.");
    } finally {
      setLoading(null);
    }
  }, []);

  const runSample = useCallback(async () => {
    setLoading('sample');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/batch/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config, options }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'The sample batch stopped. Check the settings and run it again.');
        return;
      }
      setBatchResult(data as BatchResult);
    } catch {
      setErrorMsg("Couldn't reach the factory server. Check that it's running, then try again.");
    } finally {
      setLoading(null);
    }
  }, [config, options]);

  useEffect(() => {
    void loadDisk();
  }, [loadDisk]);

  const resetOptions = useCallback(() => setOptions(DEFAULT_RUN_OPTIONS), []);

  return {
    config,
    setConfig,
    options,
    setOptions,
    resetOptions,
    batchResult,
    searchedDirs,
    loading,
    errorMsg,
    loadDisk,
    runSample,
  };
}
