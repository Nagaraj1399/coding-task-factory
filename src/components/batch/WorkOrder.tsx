import { FolderOpen, Play } from 'lucide-react';
import type { PipelineConfig } from '../../types/factory';
import type { BatchRunOptions } from '../../hooks/useBatchRun';
import { ADVANCED_FIELDS, BATCH_COPY, FAULT_DRILL_TOGGLES, SOLVER_ATTEMPTS_LABEL } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Disclosure } from '../ui/Disclosure';
import { CommandBox } from './CommandBox';

export interface WorkOrderProps {
  readonly config: PipelineConfig;
  readonly onChangeConfig: (next: PipelineConfig) => void;
  readonly options: BatchRunOptions;
  readonly onChangeOptions: (next: BatchRunOptions) => void;
  readonly onResetOptions: () => void;
  readonly onRunSample: () => void;
  readonly onLoadDisk: () => void;
  readonly loading: 'disk' | 'sample' | null;
  readonly repoName: string;
}

/** The input side of the factory: what to read, how many tasks, and the run action. */
export function WorkOrder({ config, onChangeConfig, options, onChangeOptions, onResetOptions, onRunSample, onLoadDisk, loading, repoName }: Readonly<WorkOrderProps>) {
  const command = `python pipeline/cli.py generate --adapter ${config.adapter} --repo ${config.repo_root} --count ${config.task_count} --out ${config.out_dir} --base-commit ${config.base_commit}`;

  return (
    <Sheet labelledBy="work-order-title">
      <SheetHeader id="work-order-title" title={BATCH_COPY.workOrder} />

      <dl className="divide-y divide-outline-variant border-y border-outline-variant text-body-sm">
        <div className="py-sm flex items-baseline justify-between gap-md">
          <dt className="text-on-surface-variant">{BATCH_COPY.repository}</dt>
          <dd className="font-code text-code text-on-surface text-right">{repoName}</dd>
        </div>
        <div className="py-sm flex flex-col gap-xs">
          <dt className="text-on-surface-variant">{BATCH_COPY.commit}</dt>
          <dd className="font-code text-code text-on-surface break-all">{config.base_commit}</dd>
        </div>
        <div className="py-sm flex items-baseline justify-between gap-md">
          <dt className="text-on-surface-variant">{BATCH_COPY.adapter}</dt>
          <dd className="font-code text-code text-on-surface">{config.adapter}</dd>
        </div>
        <div className="py-sm flex items-baseline justify-between gap-md">
          <dt className="text-on-surface-variant">{BATCH_COPY.model}</dt>
          <dd className="font-code text-code text-on-surface text-right break-all">{config.model}</dd>
        </div>
      </dl>

      <Field
        label={BATCH_COPY.tasksToGenerate}
        type="number"
        min={1}
        max={10}
        value={config.task_count}
        onChange={(e) => onChangeConfig({ ...config, task_count: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
      />

      <div className="flex flex-col gap-sm">
        <Button
          variant="primary"
          fullWidth
          disabled={loading !== null}
          onClick={onRunSample}
          icon={<Play className="size-[16px]" aria-hidden="true" />}
        >
          {loading === 'sample' ? BATCH_COPY.runningSample : BATCH_COPY.runSample}
        </Button>
        <Button
          fullWidth
          disabled={loading !== null}
          onClick={onLoadDisk}
          icon={<FolderOpen className="size-[16px]" aria-hidden="true" />}
        >
          {loading === 'disk' ? BATCH_COPY.loadingDisk : BATCH_COPY.loadDisk}
        </Button>
      </div>

      <div className="flex flex-col divide-y divide-outline-variant border-y border-outline-variant">
        <Disclosure summary={BATCH_COPY.advanced}>
          {ADVANCED_FIELDS.map((f) => (
            <Field
              key={f.key}
              label={f.label}
              mono
              value={config[f.key]}
              onChange={(e) => onChangeConfig({ ...config, [f.key]: e.target.value })}
            />
          ))}
          <Field
            label={SOLVER_ATTEMPTS_LABEL}
            type="number"
            min={1}
            max={5}
            value={options.maxSolverAttempts}
            onChange={(e) => onChangeOptions({ ...options, maxSolverAttempts: Math.max(1, Math.min(5, Number(e.target.value) || 1)) })}
          />
        </Disclosure>

        <Disclosure summary={BATCH_COPY.faultDrills}>
          <p className="text-body-sm text-on-surface-variant">{BATCH_COPY.faultDrillsHint}</p>
          <div className="flex flex-col gap-sm">
            {FAULT_DRILL_TOGGLES.map((t) => (
              <label key={t.key} className="flex items-start gap-sm text-body-sm text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={options[t.key]}
                  onChange={(e) => onChangeOptions({ ...options, [t.key]: e.target.checked })}
                  className="mt-[2px] size-[16px] accent-secondary"
                />
                {t.label}
              </label>
            ))}
          </div>
          <Button variant="quiet" className="self-start -ml-sm" onClick={onResetOptions}>
            {BATCH_COPY.resetDrills}
          </Button>
        </Disclosure>
      </div>

      <div className="flex flex-col gap-xs">
        <span className="text-body-sm text-on-surface-variant">{BATCH_COPY.runOnMachine}</span>
        <CommandBox command={command} />
      </div>
    </Sheet>
  );
}
