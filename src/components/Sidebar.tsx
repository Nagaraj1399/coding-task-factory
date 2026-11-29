import React from 'react';
import {
  Boxes,
  CheckSquare,
  Code2,
  FolderGit2,
  Layers,
  X,
} from 'lucide-react';

export type NavSection =
  | 'batch'
  | 'inspector'
  | 'adapters'
  | 'hardening'
  | 'source';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  taskCount: number;
  verifiedCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'batch', label: 'Batch Generator', icon: Layers },
  { id: 'inspector', label: 'Harbor Inspector', icon: Boxes },
  { id: 'adapters', label: 'Adapter & Repo', icon: FolderGit2 },
  { id: 'hardening', label: 'Hardening Suite', icon: CheckSquare },
  { id: 'source', label: 'Python Modules', icon: Code2 },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  taskCount,
  verifiedCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-5 border-b border-slate-100">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Coding Task Factory
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Primary workspace navigation" className="mt-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-slate-100 px-2 space-y-1.5 text-xs text-slate-500">
        <div className="flex items-center justify-between">
          <span>Active Batch</span>
          <span className="font-mono tabular-nums text-slate-900 font-medium">
            {verifiedCount}/{taskCount} PASS
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Contract</span>
          <span className="font-mono text-slate-700">Harbor v1.0</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Adapter</span>
          <span className="font-mono text-slate-700">shelfkeeper_demo</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[248px] shrink-0">{navContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] h-full">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
