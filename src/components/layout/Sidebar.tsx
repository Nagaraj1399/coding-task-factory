import type { ComponentType } from 'react';
import { Code2, Factory, FolderGit2, Grid3x3, ListChecks, Package, X } from 'lucide-react';
import { DATA_SOURCE, NAV_ITEMS, PRODUCT_NAME, SIDEBAR_STATUS, type NavSection } from '../../data/uiCopy';
import type { DataSourceKind } from '../../types/factory';

export interface SidebarProps {
  readonly active: NavSection;
  readonly onSelect: (section: NavSection) => void;
  readonly verified: number | null;
  readonly total: number | null;
  readonly repoName: string;
  readonly dataSource: DataSourceKind | null;
  readonly mobileOpen: boolean;
  readonly onCloseMobile: () => void;
}

const ICONS: Record<NavSection, ComponentType<{ className?: string }>> = {
  batch: Factory,
  variation: Grid3x3,
  inspector: Package,
  repository: FolderGit2,
  tests: ListChecks,
  source: Code2,
};

/** Ink machine panel holding navigation and the last batch status. */
export function Sidebar({ active, onSelect, verified, total, repoName, dataSource, mobileOpen, onCloseMobile }: Readonly<SidebarProps>) {
  const panel = (
    <div className="h-full bg-inverse-surface text-inverse-on-surface flex flex-col justify-between p-lg gap-xl">
      <div className="flex flex-col gap-xl">
        <div className="flex items-center justify-between gap-sm pb-md border-b border-inverse-line">
          <button
            type="button"
            onClick={() => {
              onSelect('batch');
              onCloseMobile();
            }}
            className="text-title-sm font-bold stretch-wider text-left"
          >
            {PRODUCT_NAME}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-xs rounded-sm text-inverse-muted hover:text-inverse-on-surface"
          >
            <X className="size-[18px]" />
          </button>
        </div>

        <nav aria-label="Primary" className="flex flex-col gap-[2px]">
          {NAV_ITEMS.map((item) => {
            const Icon = ICONS[item.id];
            const isActive = item.id === active;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile();
                }}
                className={`flex items-center gap-sm px-3 py-[9px] rounded-sm text-body-sm font-semibold text-left transition-colors border-l-[3px] ${
                  isActive
                    ? 'bg-tertiary text-on-tertiary border-inverse-on-surface'
                    : 'border-transparent text-inverse-muted hover:text-inverse-on-surface hover:bg-inverse-line'
                }`}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <dl className="pt-md border-t border-inverse-line flex flex-col gap-sm text-body-sm">
        <div className="flex items-center justify-between gap-sm">
          <dt className="text-inverse-muted">{SIDEBAR_STATUS.lastBatch}</dt>
          <dd className="font-semibold tabular-nums">
            {verified === null || total === null ? SIDEBAR_STATUS.noBatch : SIDEBAR_STATUS.verifiedOf(verified, total)}
          </dd>
        </div>
        {dataSource && (
          <div className="flex items-center justify-between gap-sm">
            <dt className="text-inverse-muted">{SIDEBAR_STATUS.results}</dt>
            <dd className={dataSource === 'real' ? 'font-semibold' : 'text-inverse-muted'}>{DATA_SOURCE[dataSource].label}</dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-sm">
          <dt className="text-inverse-muted">{SIDEBAR_STATUS.repository}</dt>
          <dd className="font-code text-code">{repoName}</dd>
        </div>
        <div className="flex items-center justify-between gap-sm">
          <dt className="text-inverse-muted">{SIDEBAR_STATUS.harbor}</dt>
          <dd className="tabular-nums">{SIDEBAR_STATUS.harborVersion}</dd>
        </div>
      </dl>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[248px] shrink-0 bg-inverse-surface">
        <div className="sticky top-0 h-screen">{panel}</div>
      </aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-inverse-surface/40" onClick={onCloseMobile} aria-hidden="true" />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full">{panel}</aside>
        </div>
      )}
    </>
  );
}
