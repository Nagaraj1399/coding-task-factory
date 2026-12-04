import { REPOSITORY_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';

export interface RepoHeaderProps {
  readonly repoName: string;
  readonly commit: string;
  readonly packageDir: string;
  readonly license: string;
}

/** What the factory was pointed at, with the facts a judge checks first. */
export function RepoHeader({ repoName, commit, packageDir, license }: Readonly<RepoHeaderProps>) {
  const facts = [
    { label: REPOSITORY_COPY.commit, value: commit, mono: true, wide: true },
    { label: REPOSITORY_COPY.release, value: REPOSITORY_COPY.releaseValue },
    { label: REPOSITORY_COPY.testsAtCommit, value: REPOSITORY_COPY.testsAtCommitValue },
    { label: REPOSITORY_COPY.package, value: packageDir, mono: true },
    { label: REPOSITORY_COPY.license, value: license },
  ];
  return (
    <Sheet labelledBy="repo-title" className="gap-lg">
      <div className="flex flex-col gap-xs">
        <h2 id="repo-title" className="text-display-lg text-on-surface stretch-widest break-words">
          {repoName}
        </h2>
        <p className="text-body-base text-on-surface-variant">{REPOSITORY_COPY.description}</p>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1.4fr_1fr_1fr] gap-x-lg gap-y-md pt-md border-t border-outline-variant text-body-sm">
        {facts.map((f) => (
          <div key={f.label} className="flex flex-col gap-xs min-w-0">
            <dt className="text-on-surface-variant">{f.label}</dt>
            <dd className={`text-on-surface break-all ${f.mono ? 'font-code text-code' : 'font-semibold tabular-nums'}`}>{f.value}</dd>
          </div>
        ))}
      </dl>
    </Sheet>
  );
}
