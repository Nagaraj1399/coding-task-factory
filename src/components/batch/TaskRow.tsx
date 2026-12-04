import type { TaskOutcome } from '../../types/factory';
import { BATCH_COPY, STATUS_LABELS } from '../../data/uiCopy';
import { RewardStrip } from '../ui/RewardStrip';
import { StatusChip } from '../ui/StatusChip';

export interface TaskRowProps {
  readonly task: TaskOutcome;
  readonly onInspect: (task: TaskOutcome) => void;
}

/** One manufactured task: title, what it varies, and its before/after proof. */
export function TaskRow({ task, onInspect }: Readonly<TaskRowProps>) {
  return (
    <li className="py-md flex flex-wrap items-center justify-between gap-x-lg gap-y-sm">
      <div className="flex flex-col gap-xs min-w-0 flex-1 basis-[280px]">
        <button
          type="button"
          onClick={() => onInspect(task)}
          className="text-title-sm text-on-surface text-left hover:underline underline-offset-2"
        >
          {task.title}
        </button>
        <span className="flex flex-wrap items-center gap-x-md gap-y-xs text-body-sm text-on-surface-variant">
          {task.click_area && <span className="text-on-surface">{task.click_area}</span>}
          <span className="font-code text-code">{task.varies_axis}</span>
          <span className="tabular-nums">{BATCH_COPY.tries(task.attempts_used)}</span>
          {task.mutation_score && task.mutation_score.total > 0 && (
            <span className="tabular-nums">{BATCH_COPY.mutation(task.mutation_score.caught, task.mutation_score.total)}</span>
          )}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-md">
        <RewardStrip
          before={task.nop_reward}
          after={task.oracle_reward}
          beforeLabel={BATCH_COPY.before}
          afterLabel={BATCH_COPY.after}
        />
        <StatusChip
          tone={task.verified ? 'success' : 'error'}
          label={task.verified ? STATUS_LABELS.verified : STATUS_LABELS.unverified}
        />
        <button
          type="button"
          onClick={() => onInspect(task)}
          className="text-body-sm font-semibold text-on-surface underline underline-offset-2 decoration-outline hover:decoration-on-surface"
        >
          {BATCH_COPY.inspect}
        </button>
      </div>
    </li>
  );
}
