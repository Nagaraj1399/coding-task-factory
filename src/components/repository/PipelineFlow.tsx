import { useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { FLOW_COPY } from '../../data/uiCopy';
import { Sheet } from '../ui/Sheet';
import { SheetHeader } from '../ui/SheetHeader';
import { Button } from '../ui/Button';

export interface PipelineFlowProps {}

/** Exportable SVG of the pipeline for the submission deck. */
export function PipelineFlow(_props: Readonly<PipelineFlowProps>) {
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
    <Sheet labelledBy="flow-title">
      <SheetHeader
        id="flow-title"
        title={FLOW_COPY.title}
        meta={FLOW_COPY.meta}
        action={
          <div className="flex items-center gap-sm">
            <Button
              onClick={() => void handleCopySvg()}
              icon={copied ? <Check className="size-[16px]" aria-hidden="true" /> : <Copy className="size-[16px]" aria-hidden="true" />}
            >
              {copied ? FLOW_COPY.copied : FLOW_COPY.copySvg}
            </Button>
            <Button onClick={handleDownloadSvg} icon={<Download className="size-[16px]" aria-hidden="true" />}>
              {FLOW_COPY.downloadSvg}
            </Button>
          </div>
        }
      />
      <div className="overflow-x-auto -mx-lg px-lg">
        <svg
          ref={svgRef}
          viewBox="0 0 1120 356"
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
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#556070" />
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
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#9A6A00" />
            </marker>
          </defs>

          {/* Clean white canvas for direct slide reuse */}
          <rect x="0" y="0" width="1120" height="356" rx="8" fill="#FFFFFF" />

          {/* Header Strip inside SVG */}
          <text
            x="24"
            y="28"
            fill="#16233A"
            fontFamily="Archivo Variable, Archivo, system-ui, sans-serif"
            fontSize="13"
            fontWeight="700"
          >
            Coding Task Factory — Harbor 0.25 Pipeline (pallets/click @ cf19179e8e2fd54c601378cec9e0d21bb12b6fb1)
          </text>
          <text
            x="1096"
            y="28"
            textAnchor="end"
            fill="#6B7686"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
            fontSize="11"
          >
            schema_version = &quot;1.4&quot; · RepoAdapter seam
          </text>
          <line x1="24" y1="40" x2="1096" y2="40" stroke="#D3D6D1" strokeWidth="1" />

          {/* ROW 1: Stages 1 -> 2 -> 3 -> 4 */}
          {/* Stage 1: Ideator */}
          <g transform="translate(24, 68)">
            <rect width="232" height="84" rx="8" fill="#F7F7F5" stroke="#D3D6D1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#2C4A7A" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fontWeight="700">
              01  Ideator
            </text>
            <text x="14" y="44" fill="#16233A" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="13" fontWeight="700">
              Task Spec Proposal
            </text>
            <text x="14" y="61" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              ClickAdapter AST + Groq
            </text>
            <text x="14" y="75" fill="#556070" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10">
              openai/gpt-oss-120b
            </text>
          </g>

          {/* Arrow 1 -> 2 */}
          <line x1="256" y1="110" x2="294" y2="110" stroke="#556070" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 2: Novelty Check */}
          <g transform="translate(300, 68)">
            <rect width="232" height="84" rx="8" fill="#F7F7F5" stroke="#D3D6D1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#2C4A7A" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fontWeight="700">
              02  Novelty check
            </text>
            <text x="14" y="44" fill="#16233A" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="13" fontWeight="700">
              Scope &amp; Upstream Filter
            </text>
            <text x="14" y="61" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              Rejects existing Click features,
            </text>
            <text x="14" y="75" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              bug fixes, exploits, network deps
            </text>
          </g>

          {/* Arrow 2 -> 3 */}
          <line x1="532" y1="110" x2="570" y2="110" stroke="#556070" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 3: Variation Guard */}
          <g transform="translate(576, 68)">
            <rect width="232" height="84" rx="8" fill="#F7F7F5" stroke="#D3D6D1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#2C4A7A" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fontWeight="700">
              03  Variation guard
            </text>
            <text x="14" y="44" fill="#16233A" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="13" fontWeight="700">
              Axis Deduplication
            </text>
            <text x="14" y="61" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              Case/whitespace canonical check
            </text>
            <text x="14" y="75" fill="#556070" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10">
              5 distinct Click subsystems
            </text>
          </g>

          {/* Retry arc: Stage 3 -> Stage 1 */}
          <path
            d="M 692 68 L 692 52 L 140 52 L 140 64"
            fill="none"
            stroke="#9A6A00"
            strokeWidth="1.25"
            strokeDasharray="4 3"
            markerEnd="url(#arrow-amber)"
          />
          <rect x="330" y="43" width="184" height="16" rx="3" fill="#FFFFFF" />
          <text
            x="422"
            y="54"
            textAnchor="middle"
            fill="#7A5400"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
            fontSize="9.5"
            fontWeight="600"
          >
            retry on duplicate / covered
          </text>

          {/* Arrow 3 -> 4 */}
          <line x1="808" y1="110" x2="846" y2="110" stroke="#556070" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 4: Reference Solver */}
          <g transform="translate(852, 68)">
            <rect width="244" height="84" rx="8" fill="#DCE1EA" stroke="#8A93A0" strokeWidth="1.5" />
            <text x="14" y="23" fill="#2C4A7A" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fontWeight="700">
              04  Reference solver
            </text>
            <text x="14" y="44" fill="#16233A" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="13" fontWeight="700">
              Self-Healing Patch Loop
            </text>
            <text x="14" y="61" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              Generates solution.patch + tests;
            </text>
            <text x="14" y="75" fill="#2C4A7A" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10">
              retries with pytest tracebacks
            </text>
          </g>

          {/* Connector Row 1 (Stage 4) -> Row 2 (Stage 5) */}
          <path
            d="M 974 152 L 974 182 L 140 182 L 140 206"
            fill="none"
            stroke="#556070"
            strokeWidth="1.5"
            markerEnd="url(#arrow-slate)"
          />

          {/* ROW 2: Stages 5 -> 6 -> 7 -> 8 */}
          {/* Stage 5: Package Writer */}
          <g transform="translate(24, 212)">
            <rect width="232" height="88" rx="8" fill="#F7F7F5" stroke="#D3D6D1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#16233A" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fontWeight="700">
              05  Package writer
            </text>
            <text x="14" y="44" fill="#16233A" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="13" fontWeight="700">
              Harbor 0.25 Scaffolder
            </text>
            <text x="14" y="61" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              10-file bundle · clean instruction.md
            </text>
            <text x="14" y="76" fill="#556070" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10">
              Dockerfile + pytest==9.2.0
            </text>
          </g>

          {/* Arrow 5 -> 6 */}
          <line x1="256" y1="256" x2="294" y2="256" stroke="#556070" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 6: Docker Validation */}
          <g transform="translate(300, 212)">
            <rect width="232" height="88" rx="8" fill="#F7F7F5" stroke="#D3D6D1" strokeWidth="1.25" />
            <text x="14" y="23" fill="#16233A" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fontWeight="700">
              06  Docker validation
            </text>
            <text x="14" y="44" fill="#16233A" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="13" fontWeight="700">
              Real P2P / F2P Discovery
            </text>
            <text x="14" y="61" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              Container pytest JUnit XML runs
            </text>
            <text x="14" y="76" fill="#556070" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10">
              writes pass_to_pass &amp; fail_to_pass
            </text>
          </g>

          {/* Self-heal feedback arc: Stage 6 -> Stage 4 */}
          <path
            d="M 416 212 L 416 196 L 1018 196 L 1018 156"
            fill="none"
            stroke="#9A6A00"
            strokeWidth="1.25"
            strokeDasharray="4 3"
            markerEnd="url(#arrow-amber)"
          />
          <rect x="615" y="187" width="210" height="16" rx="3" fill="#FFFFFF" />
          <text
            x="720"
            y="198"
            textAnchor="middle"
            fill="#7A5400"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
            fontSize="9.5"
            fontWeight="600"
          >
            self-heal on oracle failure (≤3x)
          </text>

          {/* Arrow 6 -> 7 */}
          <line x1="532" y1="256" x2="570" y2="256" stroke="#556070" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 7: Harbor nop / oracle */}
          <g transform="translate(576, 212)">
            <rect width="232" height="88" rx="8" fill="#DDF0E5" stroke="#8CC4A5" strokeWidth="1.5" />
            <text x="14" y="23" fill="#0F4A2D" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fontWeight="700">
              07  Harbor nop / oracle
            </text>
            <text x="14" y="44" fill="#16233A" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="13" fontWeight="700">
              Dual-Trial &amp; Lint Gate
            </text>
            <text x="14" y="61" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              nop == 0.0 · oracle == 1.0
            </text>
            <text x="14" y="76" fill="#0F4A2D" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10">
              harbor lint → evidence/&lt;id&gt;/
            </text>
          </g>

          {/* Arrow 7 -> 8 */}
          <line x1="808" y1="256" x2="846" y2="256" stroke="#556070" strokeWidth="1.5" markerEnd="url(#arrow-slate)" />

          {/* Stage 8: Mutation Testing */}
          <g transform="translate(852, 212)">
            <rect width="244" height="88" rx="8" fill="#DDF0E5" stroke="#8CC4A5" strokeWidth="1.5" />
            <text x="14" y="23" fill="#0F4A2D" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10" fontWeight="700">
              08  Mutation testing
            </text>
            <text x="14" y="44" fill="#16233A" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="13" fontWeight="700">
              Test Discrimination Audit
            </text>
            <text x="14" y="61" fill="#556070" fontFamily="Archivo Variable, Archivo, system-ui, sans-serif" fontSize="11">
              Mutates reference patch; verifies
            </text>
            <text x="14" y="76" fill="#0F4A2D" fontFamily="IBM Plex Mono, ui-monospace, monospace" fontSize="10">
              mutants caught / total → evidence/
            </text>
          </g>

          {/* Footer metadata inside SVG */}
          <text
            x="24"
            y="324"
            fill="#6B7686"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
            fontSize="10"
          >
            Output: tasks/&lt;feature_id&gt;/ + tasks/tasks.jsonl + evidence/&lt;feature_id&gt;/{'{lint.txt, mutation_report.json}'}
          </text>
          <text
            x="24"
            y="340"
            fill="#6B7686"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
            fontSize="10"
          >
            Partial float reward: 0.0 on P2P fail, else F2P_passed / F2P_total (skips/xfails neutral)
          </text>
        </svg>
      </div>
    </Sheet>
  );
}
