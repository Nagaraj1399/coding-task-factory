import { Download } from 'lucide-react';
import type { TaskOutcome } from '../../types/factory';
import { BATCH_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { Button } from '../ui/Button';
import { TaskRow } from './TaskRow';

export interface TaskOutputProps {
  readonly tasks: ReadonlyArray<TaskOutcome>;
  readonly onInspect: (task: TaskOutcome) => void;
  readonly onDownload: () => void;
  readonly hasResult: boolean;
  readonly sourcePath?: string | null;
}

/** The output side of the factory: every task package from the last batch. */
export function TaskOutput({ tasks, onInspect, onDownload, hasResult, sourcePath = null }: Readonly<TaskOutputProps>) {
  return (
    <Sheet labelledBy="output-title" className="lg:col-span-2">
      <SheetHeader
        id="output-title"
        title={BATCH_COPY.output(tasks.length)}
        meta={sourcePath ? <span className="font-code text-code">{sourcePath}</span> : undefined}
        action={
          hasResult && (
            <Button onClick={onDownload} icon={<Download className="size-[16px]" aria-hidden="true" />}>
              {BATCH_COPY.downloadJsonl}
            </Button>
          )
        }
      />
      {tasks.length === 0 ? (
        <p className="py-xl text-body-base text-on-surface-variant">{BATCH_COPY.emptyOutput}</p>
      ) : (
        <ul className="divide-y divide-outline-variant border-t border-outline-variant">
          {tasks.map((task) => (
            <TaskRow key={task.feature_id} task={task} onInspect={onInspect} />
          ))}
        </ul>
      )}
    </Sheet>
  );
}
