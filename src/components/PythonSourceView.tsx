import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { PYTHON_PIPELINE_MODULES } from '../data/pipelineModules';

interface PythonSourceViewProps {
  selectedPath: string | null;
  onSelectPath: (path: string) => void;
}

interface DiskFile {
  path: string;
  code: string;
}

export const PythonSourceView: React.FC<PythonSourceViewProps> = ({
  selectedPath,
  onSelectPath,
}) => {
  const [copied, setCopied] = useState(false);
  const [diskFiles, setDiskFiles] = useState<DiskFile[]>([]);

  useEffect(() => {
    fetch('/api/pipeline/files')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.files) && data.files.length > 0) {
          setDiskFiles(data.files);
        }
      })
      .catch(() => {
        // Fallback to static bundle if endpoint unavailable
      });
  }, []);

  const fileList: { path: string; code: string; taskGroup: string; description: string }[] =
    diskFiles.length > 0
      ? diskFiles.map((df) => {
          const meta = PYTHON_PIPELINE_MODULES.find((m) => m.path === df.path);
          return {
            path: df.path,
            code: df.code,
            taskGroup:
              meta?.taskGroup ??
              (df.path.includes('tests_pipeline/fixtures')
                ? 'Groq Fixtures'
                : df.path.includes('tests_pipeline')
                ? 'Tests (tests_pipeline)'
                : 'Pipeline Core'),
            description: meta?.description ?? 'Workspace file synced from disk.',
          };
        })
      : PYTHON_PIPELINE_MODULES;

  const activeModule =
    fileList.find((m) => m.path === selectedPath) ?? fileList[0];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeModule.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadModule = () => {
    const blob = new Blob([activeModule.code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeModule.path.split('/').pop() || 'module.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50">
        <div>
          <h2 className="text-base font-semibold text-slate-900 font-mono">
            {activeModule.path}
          </h2>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
            <span>{activeModule.taskGroup}</span>
            <span aria-hidden="true">·</span>
            <span>{activeModule.description}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadModule}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download file</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4">
        <div className="border-b lg:border-b-0 lg:border-r border-slate-200 p-3 space-y-1 bg-slate-50/50 max-h-[640px] overflow-y-auto">
          {fileList.map((mod) => {
            const active = mod.path === activeModule.path;
            return (
              <button
                key={mod.path}
                type="button"
                onClick={() => onSelectPath(mod.path)}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-xs font-mono text-left transition-colors ${
                  active
                    ? 'bg-slate-900 text-white font-medium'
                    : 'text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{mod.path}</span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-3 bg-slate-900 overflow-x-auto max-h-[640px] overflow-y-auto">
          <pre className="p-5 text-xs font-mono text-slate-100 leading-relaxed">
            {activeModule.code}
          </pre>
        </div>
      </div>
    </div>
  );
};
