import { useState } from 'react';
import type { ModuleAstSummary } from '../../types/factory';
import { REPOSITORY_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { SegmentedControl } from '../ui/SegmentedControl';
import { CodeBlock } from '../ui/CodeBlock';

export interface ModuleExplorerProps {
  readonly modules: ReadonlyArray<ModuleAstSummary>;
  readonly packageDir: string;
}

/** Symbols and source for the click modules the factory reads. */
export function ModuleExplorer({ modules, packageDir }: Readonly<ModuleExplorerProps>) {
  const [path, setPath] = useState(modules[0]?.path ?? '');
  const mod = modules.find((m) => m.path === path) ?? modules[0];
  if (!mod) return null;
  const prefix = `${packageDir}/`;
  return (
    <Sheet labelledBy="modules-title">
      <SheetHeader id="modules-title" title={REPOSITORY_COPY.moduleExplorer} meta={REPOSITORY_COPY.lines(mod.lines)} />
      <SegmentedControl
        label={REPOSITORY_COPY.moduleExplorer}
        mono
        value={mod.path}
        onChange={setPath}
        options={modules.map((m) => ({ id: m.path, label: m.path.replace(prefix, '') }))}
      />
      <dl className="flex flex-col gap-xs text-body-sm">
        <div className="flex gap-sm">
          <dt className="text-on-surface-variant shrink-0">{REPOSITORY_COPY.classes}</dt>
          <dd className="font-code text-code text-on-surface break-words">{mod.classes.join(', ') || REPOSITORY_COPY.none}</dd>
        </div>
        <div className="flex gap-sm">
          <dt className="text-on-surface-variant shrink-0">{REPOSITORY_COPY.functions}</dt>
          <dd className="font-code text-code text-on-surface break-words">{mod.functions.join(', ') || REPOSITORY_COPY.none}</dd>
        </div>
      </dl>
      <CodeBlock code={mod.content} maxHeight="md" label={mod.path} />
    </Sheet>
  );
}
