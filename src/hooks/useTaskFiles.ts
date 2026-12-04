import { useEffect, useMemo, useState } from 'react';
import type { TaskOutcome } from '../types/factory';

export interface TaskFile {
  path: string;
  content: string;
}

/** Lists a task's Harbor files in folder order and tracks the selected one. */
export function useTaskFiles(task: TaskOutcome | null) {
  const files = useMemo<TaskFile[]>(() => {
    if (!task) return [];
    const hf = task.harbor_files;
    const list: TaskFile[] = [
      { path: 'instruction.md', content: hf['instruction.md'] },
      { path: 'task.toml', content: hf['task.toml'] },
      { path: 'environment/Dockerfile', content: hf['environment/Dockerfile'] },
      { path: 'solution/solve.sh', content: hf['solution/solve.sh'] },
      { path: 'solution/solution.patch', content: hf['solution/solution.patch'] },
      { path: 'tests/test.sh', content: hf['tests/test.sh'] },
      { path: hf.feature_test_path, content: hf.feature_test_code },
      { path: 'tests/fail_to_pass.json', content: hf['tests/fail_to_pass.json'] },
      { path: 'tests/pass_to_pass.json', content: hf['tests/pass_to_pass.json'] },
      { path: 'tests/compute_reward.py', content: hf['tests/compute_reward.py'] },
    ];
    if (hf['validation_report.json']) list.push({ path: 'validation_report.json', content: hf['validation_report.json'] });
    if (task.lint_output) list.push({ path: `evidence/${task.feature_id}/lint.txt`, content: task.lint_output });
    return list;
  }, [task]);

  const [selectedPath, setSelectedPath] = useState('instruction.md');

  useEffect(() => {
    setSelectedPath('instruction.md');
  }, [task?.feature_id]);

  const selected = files.find((f) => f.path === selectedPath) ?? files[0] ?? null;
  return { files, selected, setSelectedPath };
}
