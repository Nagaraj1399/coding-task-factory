import React, { useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

export const PipelineFlowDiagram: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copied, setCopied] = useState(false);

  const getStandaloneSvg = (): string => {
    if (!svgRef.current) return '';
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgRef.current);
    if (!source.includes('xmlns="http://www.w3.org/2000/svg"')) {
      source = source.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n${source}`;
  };

  const handleDownloadSvg = () => {
    const svgText = getStandaloneSvg();
    if (!svgText) return;
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'coding-task-factory-pipeline-flow.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySvg = async () => {
    const svgText = getStandaloneSvg();
    if (!svgText) return;
    await navigator.clipboard.writeText(svgText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Pipeline Flow Architecture
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Matches <span className="font-mono text-slate-700">docs/TECHNICAL.md</span> · Exportable vector SVG for submission architecture slides.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopySvg}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied SVG' : 'Copy SVG'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download SVG</span>
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <svg
          ref={svgRef}
          viewBox="0 0 1120 340"
          role="img"
          aria-label="Coding Task Factory 8-stage pipeline architecture: Ideator, Novelty Check, Variation Guard, Reference Solver with self-healing retries, Package Writer, Docker Validation, Harbor nop and oracle, and Mutation Testing"
          className="w-full min-w-[780px] h-auto block"
        >
          <defs>
            <marker
              id="arrow-slate"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
            </marker>
            <marker
              id="arrow-amber"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
            </marker>
          </defs>

          {/* Clean white canvas for direct slide reuse */}
          <rect x="0" y="0" width="1120" height="340" rx="8" fill="#FFFFFF" />

          {/* Header Strip inside SVG */}
          <text
            x="24"
            y="28"
            fill="#0F172A"
            fontFamily="Plus Jakarta Sans, system-ui, -apple-system, sans-serif"
            fontSize="13"
            fontWeight="700"
          >
            Coding Task Factory — Harbor 0.25 Pipeline (pallets/click @ cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
          </text>
          <text
            x="1096"
            y="28"
            textAnchor="end"
            fill="#64748B"
            fontFamily="JetBrains Mono, ui-monospace, monospace"
            fontSize="11"
          >
            schema_version = &quot;1.4&quot; · RepoAdapter seam
          </text>
          <line x1="24" y1="40" x2="1096" y2="40" stroke="#E2E8F0" strokeWidth="1" />

          {/* ROW 1: Stages 1 -> 2 -> 3 -> 4 */}
          {/* Stage 1: Ideator */}
          <g transform="translate(24, 68)">
            <rect width="232" height="84" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#2563EB" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
              01 · IDEATOR
            </text>
            <text x="14" y="44" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="700">
              Task Spec Proposal
            </text>
            <text x="14" y="61" fill="#475569" fontFamily="DM Sans, sans-serif" fontSize="11">
              ClickAdapter AST + Groq
            </text>
            <text x="14" y="75" fill="#64748B" fontFamily="JetBrains Mono, monospace" fontSize="10">
              openai/gpt-oss-120b
            </text>
          </g>

          {/* Arrow 1 -> 2 */}
          <line x1="256" y1="110" x2="294" y2="110" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 2: Novelty Check */}
          <g transform="translate(300, 68)">
            <rect width="232" height="84" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#2563EB" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
              02 · NOVELTY CHECK
            </text>
            <text x="14" y="44" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="700">
              Scope &amp; Upstream Filter
            </text>
            <text x="14" y="61" fill="#475569" fontFamily="DM Sans, sans-serif" fontSize="11">
              Rejects existing Click features,
            </text>
            <text x="14" y="75" fill="#475569" fontFamily="DM Sans, sans-serif" fontSize="11">
              bug fixes, exploits, network deps
            </text>
          </g>

          {/* Arrow 2 -> 3 */}
          <line x1="532" y1="110" x2="570" y2="110" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 3: Variation Guard */}
          <g transform="translate(576, 68)">
            <rect width="232" height="84" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#2563EB" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
              03 · VARIATION GUARD
            </text>
            <text x="14" y="44" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="700">
              Axis Deduplication
            </text>
            <text x="14" y="61" fill="#475569" fontFamily="DM Sans, sans-serif" fontSize="11">
              Case/whitespace canonical check
            </text>
            <text x="14" y="75" fill="#64748B" fontFamily="JetBrains Mono, monospace" fontSize="10">
              5 distinct Click subsystems
            </text>
          </g>

          {/* Retry arc: Stage 3 -> Stage 1 */}
          <path
            d="M 692 68 L 692 52 L 140 52 L 140 64"
            fill="none"
            stroke="#D97706"
            strokeWidth="1.25"
            strokeDasharray="4 3"
            markerEnd="url(#arrow-amber)"
          />
          <rect x="330" y="43" width="184" height="16" rx="3" fill="#FFFFFF" />
          <text
            x="422"
            y="54"
            textAnchor="middle"
            fill="#B45309"
            fontFamily="JetBrains Mono, monospace"
            fontSize="9.5"
            fontWeight="600"
          >
            retry on duplicate / covered
          </text>

          {/* Arrow 3 -> 4 */}
          <line x1="808" y1="110" x2="846" y2="110" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 4: Reference Solver */}
          <g transform="translate(852, 68)">
            <rect width="244" height="84" rx="8" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
            <text x="14" y="23" fill="#1D4ED8" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
              04 · REFERENCE SOLVER
            </text>
            <text x="14" y="44" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="700">
              Self-Healing Patch Loop
            </text>
            <text x="14" y="61" fill="#334155" fontFamily="DM Sans, sans-serif" fontSize="11">
              Generates solution.patch + tests;
            </text>
            <text x="14" y="75" fill="#1D4ED8" fontFamily="JetBrains Mono, monospace" fontSize="10">
              retries with pytest tracebacks
            </text>
          </g>

          {/* Connector Row 1 (Stage 4) -> Row 2 (Stage 5) */}
          <path
            d="M 974 152 L 974 182 L 140 182 L 140 206"
            fill="none"
            stroke="#475569"
            strokeWidth="1.5"
            markerEnd="url(#arrow-slate)"
          />

          {/* ROW 2: Stages 5 -> 6 -> 7 -> 8 */}
          {/* Stage 5: Package Writer */}
          <g transform="translate(24, 212)">
            <rect width="232" height="88" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#0F172A" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
              05 · PACKAGE WRITER
            </text>
            <text x="14" y="44" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="700">
              Harbor 0.25 Scaffolder
            </text>
            <text x="14" y="61" fill="#475569" fontFamily="DM Sans, sans-serif" fontSize="11">
              10-file bundle · clean instruction.md
            </text>
            <text x="14" y="76" fill="#64748B" fontFamily="JetBrains Mono, monospace" fontSize="10">
              Dockerfile + pytest==9.2.0
            </text>
          </g>

          {/* Arrow 5 -> 6 */}
          <line x1="256" y1="256" x2="294" y2="256" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 6: Docker Validation */}
          <g transform="translate(300, 212)">
            <rect width="232" height="88" rx="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#0F172A" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
              06 · DOCKER VALIDATION
            </text>
            <text x="14" y="44" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="700">
              Real P2P / F2P Discovery
            </text>
            <text x="14" y="61" fill="#475569" fontFamily="DM Sans, sans-serif" fontSize="11">
              Container pytest JUnit XML runs
            </text>
            <text x="14" y="76" fill="#64748B" fontFamily="JetBrains Mono, monospace" fontSize="10">
              writes pass_to_pass &amp; fail_to_pass
            </text>
          </g>

          {/* Self-heal feedback arc: Stage 6 -> Stage 4 */}
          <path
            d="M 416 212 L 416 196 L 1018 196 L 1018 156"
            fill="none"
            stroke="#D97706"
            strokeWidth="1.25"
            strokeDasharray="4 3"
            markerEnd="url(#arrow-amber)"
          />
          <rect x="615" y="187" width="210" height="16" rx="3" fill="#FFFFFF" />
          <text
            x="720"
            y="198"
            textAnchor="middle"
            fill="#B45309"
            fontFamily="JetBrains Mono, monospace"
            fontSize="9.5"
            fontWeight="600"
          >
            self-heal on oracle failure (≤3x)
          </text>

          {/* Arrow 6 -> 7 */}
          <line x1="532" y1="256" x2="570" y2="256" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 7: Harbor nop / oracle */}
          <g transform="translate(576, 212)">
            <rect width="232" height="88" rx="8" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1.5" />
            <text x="14" y="23" fill="#047857" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
              07 · HARBOR NOP / ORACLE
            </text>
            <text x="14" y="44" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="700">
              Dual-Trial &amp; Lint Gate
            </text>
            <text x="14" y="61" fill="#334155" fontFamily="DM Sans, sans-serif" fontSize="11">
              nop == 0.0 · oracle == 1.0
            </text>
            <text x="14" y="76" fill="#047857" fontFamily="JetBrains Mono, monospace" fontSize="10">
              harbor lint → evidence/&lt;id&gt;/
            </text>
          </g>

          {/* Arrow 7 -> 8 */}
          <line x1="808" y1="256" x2="846" y2="256" stroke="#475569" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 8: Mutation Testing */}
          <g transform="translate(852, 212)">
            <rect width="244" height="88" rx="8" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1.5" />
            <text x="14" y="23" fill="#047857" fontFamily="JetBrains Mono, monospace" fontSize="10" fontWeight="700">
              08 · MUTATION TESTING
            </text>
            <text x="14" y="44" fill="#0F172A" fontFamily="Plus Jakarta Sans, sans-serif" fontSize="13" fontWeight="700">
              Test Discrimination Audit
            </text>
            <text x="14" y="61" fill="#334155" fontFamily="DM Sans, sans-serif" fontSize="11">
              Mutates reference patch; verifies
            </text>
            <text x="14" y="76" fill="#047857" fontFamily="JetBrains Mono, monospace" fontSize="10">
              mutants caught / total → evidence/
            </text>
          </g>

          {/* Footer metadata inside SVG */}
          <text
            x="24"
            y="324"
            fill="#64748B"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10"
          >
            Output: tasks/&lt;feature_id&gt;/ + tasks/tasks.jsonl + evidence/&lt;feature_id&gt;/{'{lint.txt, mutation_report.json}'}
          </text>
          <text
            x="1096"
            y="324"
            textAnchor="end"
            fill="#64748B"
            fontFamily="JetBrains Mono, monospace"
            fontSize="10"
          >
            Partial float reward: 0.0 on P2P fail, else F2P_passed / F2P_total (skips/xfails neutral)
          </text>
        </svg>
      </div>
    </section>
  );
};
