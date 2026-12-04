import { useEffect, useMemo, useState } from 'react';
import { PYTHON_PIPELINE_MODULES } from '../data/pipelineModules';
import { SOURCE_COPY, SOURCE_DESCRIPTIONS } from '../data/uiCopy';

export interface SourceFile {
  path: string;
  code: string;
  group: string;
  description: string;
}

function groupFor(path: string): string {
  if (path.includes('tests_pipeline/fixtures')) return SOURCE_COPY.groups.fixtures;
  if (path.includes('tests_pipeline')) return SOURCE_COPY.groups.tests;
  if (path.includes('/adapters/')) return SOURCE_COPY.groups.adapters;
  return SOURCE_COPY.groups.pipeline;
}

/** Loads pipeline source from the server, falling back to the bundled copy. */
export function useSourceFiles(initialPath: string | null) {
  const [diskFiles, setDiskFiles] = useState<{ path: string; code: string }[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(initialPath);

  useEffect(() => {
    fetch('/api/pipeline/files')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.files) && data.files.length > 0) setDiskFiles(data.files);
      })
      .catch(() => {
        // The bundled copy is used when the endpoint is unavailable.
      });
  }, []);

  useEffect(() => {
    if (initialPath) setSelectedPath(initialPath);
  }, [initialPath]);

  const files = useMemo<SourceFile[]>(() => {
    const raw = diskFiles.length > 0 ? diskFiles : PYTHON_PIPELINE_MODULES.map((m) => ({ path: m.path, code: m.code }));
    return raw.map((f) => ({
      path: f.path,
      code: f.code,
      group: groupFor(f.path),
      description: SOURCE_DESCRIPTIONS[f.path] ?? SOURCE_COPY.defaultDescription,
    }));
  }, [diskFiles]);

  const grouped = useMemo(() => {
    const order = Object.values(SOURCE_COPY.groups);
    return order
      .map((group) => ({ group, files: files.filter((f) => f.group === group) }))
      .filter((g) => g.files.length > 0);
  }, [files]);

  const selected =
    files.find((f) => f.path === selectedPath) ??
    files.find((f) => f.path === 'pipeline/scaffolder.py') ??
    files[0] ??
    null;

  return { grouped, selected, setSelectedPath };
}
