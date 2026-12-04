import { formatReward } from '../lib/reward';

export type NavSection = 'batch' | 'variation' | 'inspector' | 'repository' | 'tests' | 'source';

export const PRODUCT_NAME = 'Coding Task Factory';

export const NAV_ITEMS: ReadonlyArray<{ id: NavSection; label: string }> = [
  { id: 'batch', label: 'Run a batch' },
  { id: 'variation', label: 'Variation map' },
  { id: 'inspector', label: 'Task packages' },
  { id: 'repository', label: 'Repository' },
  { id: 'tests', label: 'Pipeline tests' },
  { id: 'source', label: 'Source code' },
];

export const DATA_SOURCE = {
  real: { label: 'Real results', hint: 'Loaded from task folders and evidence files on disk.' },
  demo: { label: 'Sample data', hint: 'Simulated run for exploring the dashboard. Not real Docker or Harbor results.' },
};

export const SIDEBAR_STATUS = {
  lastBatch: 'Last batch',
  repository: 'Repository',
  results: 'Results',
  harbor: 'Harbor',
  harborVersion: '0.25',
  noBatch: 'Not run yet',
  verifiedOf: (verified: number, total: number) => `${verified} of ${total} verified`,
};

export const STATIONS = [
  { id: 'ideate', name: 'Ideate' },
  { id: 'novelty', name: 'Novelty check' },
  { id: 'variation', name: 'Variation guard' },
  { id: 'solver', name: 'Reference solver' },
  { id: 'package', name: 'Package' },
  { id: 'docker', name: 'Docker trial' },
  { id: 'harbor', name: 'Harbor check' },
  { id: 'mutation', name: 'Mutation test' },
] as const;

export const BATCH_COPY = {
  title: 'Run a batch',
  productionLineLabel: 'Production line',
  idleCount: 'Waiting',
  workOrder: 'Work order',
  repository: 'Repository',
  commit: 'Commit',
  model: 'Model',
  adapter: 'Adapter',
  tasksToGenerate: 'Tasks to generate',
  runSample: 'Run sample batch',
  runningSample: 'Running sample batch…',
  loadDisk: 'Load results from disk',
  loadingDisk: 'Loading…',
  runOnMachine: 'Run the real pipeline on your machine:',
  emptyTitle: 'No task packages loaded yet',
  emptyBody: (dirs: string[]) =>
    `No pipeline output was found in ${dirs.length ? dirs.join(', ') : 'the output folders'}. Run the command below on your machine, then load the results here, or run a sample batch to explore.`,
  source: 'Source',
  advanced: 'Advanced settings',
  faultDrills: 'Fault drills',
  faultDrillsHint: 'Inject a fault to check the pipeline fails safely. These run in the sample engine.',
  resetDrills: 'Reset drills',
  copyCommand: 'Copy command',
  copied: 'Copied',
  output: (n: number) => `${n} task package${n === 1 ? '' : 's'}`,
  emptyOutput: 'Load results from disk or run a sample batch to see task packages here.',
  mutation: (caught: number, total: number) => `${caught} of ${total} mutants caught`,
  downloadJsonl: 'Download tasks.jsonl',
  inspect: 'Inspect',
  tries: (n: number) => `${n} ${n === 1 ? 'try' : 'tries'}`,
  before: 'Before',
  after: 'After',
  variationGuard: 'Variation guard',
  variationSummary: (attempts: number, accepted: number, rejected: number) =>
    `${attempts} ideation attempts, ${accepted} accepted, ${rejected} rejected`,
  slotTry: (slot: number, attempt: number) => `Slot ${slot}, try ${attempt}`,
  haltedTitle: 'The pipeline stopped before producing tasks',
};

export const ADVANCED_FIELDS = [
  { key: 'repo_root', label: 'Local repository folder' },
  { key: 'repo_url', label: 'Repository URL' },
  { key: 'base_commit', label: 'Base commit (40 characters)' },
  { key: 'out_dir', label: 'Output folder' },
  { key: 'model', label: 'Model' },
  { key: 'test_command', label: 'Test command' },
] as const;

export const SOLVER_ATTEMPTS_LABEL = 'Solver attempts per task';

export const FAULT_DRILL_TOGGLES = [
  { key: 'simulateDuplicateCollision', label: 'Propose a duplicate variation axis' },
  { key: 'simulateOracleFailure', label: 'Make the last reference solution fail' },
  { key: 'simulateDockerUnavailable', label: 'Stop Docker' },
] as const;

export const STATUS_LABELS = {
  verified: 'Verified',
  unverified: 'Unverified',
  accepted: 'Accepted',
  rejected: 'Rejected',
  passed: 'Passed',
  failed: 'Failed',
  skipped: 'Skipped',
  active: 'Active',
  planned: 'Planned',
  testOnly: 'Test only',
};

export const INSPECTOR_COPY = {
  title: 'Task packages',
  taskSelector: 'Choose a task package',
  emptyTitle: 'No task packages yet',
  emptyBody: 'Load results or run a sample batch first. Each task the factory produces appears here with its proof.',
  goToBatch: 'Go to Run a batch',
  beforeLabel: 'Before (nop)',
  afterLabel: 'After (oracle)',
  verdicts: {
    solvable: 'Task is solvable with the reference solution',
    discriminates: 'Feature tests fail before the change',
    regression: (n: number) => `All ${n.toLocaleString()} regression tests still pass`,
  },
  featureTests: (n: number) => `${n} feature test${n === 1 ? '' : 's'}`,
  regressionTests: (n: number) => `${n.toLocaleString()} regression test${n === 1 ? '' : 's'}`,
  solver: 'Reference solver',
  attempts: (n: number) => `${n} attempt${n === 1 ? '' : 's'}`,
  attempt: (n: number) => `Attempt ${n}`,
  dockerTrials: 'Docker trials',
  dockerImage: 'Image',
  oracleTrial: 'Oracle trial (solution applied)',
  baselineTrial: 'Baseline trial (untouched commit)',
  trialResult: (reward: number | null, passed: number, failed: number) =>
    `Reward ${formatReward(reward)}, ${passed.toLocaleString()} passed, ${failed} failed`,
  lintClean: 'Harbor lint passes (shared verifier accepted)',
  lintFindings: (n: number) => `Harbor lint reported ${n} finding${n === 1 ? '' : 's'}`,
  mutationVerdict: (caught: number, total: number) => `Feature tests caught ${caught} of ${total} broken solutions`,
  noMutation: 'No mutation report yet',
  clickArea: 'Click area',
  modules: 'Modules touched',
  fileBrowser: (n: number) => `Harbor task folder, ${n} files`,
  copyFile: 'Copy file',
  copied: 'Copied',
};

export const REPOSITORY_COPY = {
  title: 'Repository',
  description: 'Python toolkit for command-line interfaces',
  commit: 'Commit',
  release: 'Release',
  releaseValue: '8.5.1',
  testsAtCommit: 'Tests at this commit',
  testsAtCommitValue: '2,434 passed, 24 skipped',
  package: 'Package',
  license: 'License',
  adapters: 'Adapter registry',
  adaptersCount: (n: number) => `${n} adapters`,
  adaptersNote: 'Adapters let the same factory read a different repository without changing the pipeline.',
  alreadyInClick: (n: number) => `Already in click (${n})`,
  alreadyInClickHint: 'The ideator rejects features in these areas.',
  moduleExplorer: 'Module explorer',
  classes: 'Classes',
  functions: 'Functions',
  lines: (n: number) => `${n.toLocaleString()} lines`,
  none: 'None',
};

export const ADAPTER_ROWS: ReadonlyArray<{
  key: string;
  implementation: string;
  status: 'active' | 'planned' | 'testOnly';
}> = [
  { key: 'click', implementation: 'adapters.click_adapter.ClickAdapter', status: 'active' },
  { key: 'zod', implementation: 'Planned: colinhacks/zod', status: 'planned' },
  { key: 'jsoncpp', implementation: 'Planned: open-source-parsers/jsoncpp', status: 'planned' },
  { key: 'shelfkeeper_demo', implementation: 'Offline test fixture for unit tests', status: 'testOnly' },
];

export const TESTS_COPY = {
  title: 'Pipeline tests',
  modeLabel: 'Test mode',
  modes: [
    { id: 'not live and not docker', label: 'Offline' },
    { id: 'docker', label: 'Docker' },
    { id: 'live', label: 'Live' },
  ] as const,
  runTests: 'Run tests',
  running: 'Running…',
  passed: 'Passed',
  failed: 'Failed',
  skipped: 'Skipped in this mode',
  duration: 'Duration',
  skippedHint: 'Need Docker or an API key',
  matrix: 'Test matrix',
  modules: (n: number) => `${n} modules`,
  columns: { module: 'Module', file: 'Test file', tests: 'Tests', result: 'Result' },
  drills: 'Fault drills',
  runDrills: 'Run all drills',
  runningDrills: 'Running drills…',
  drillsEmpty: 'Run the drills to check how the pipeline behaves when something breaks.',
  environment: (docker: boolean, groq: boolean) =>
    `Docker ${docker ? 'available' : 'not available'}, model API key ${groq ? 'set' : 'not set'}`,
};

export const TEST_FILE_MODULES: Record<string, string> = {
  'test_ictf_config.py': 'Config',
  'test_cli.py': 'CLI',
  'test_groq_client.py': 'Model client',
  'test_task_ideator.py': 'Task ideator',
  'test_reference_solver.py': 'Reference solver',
  'test_batch.py': 'Batch runner',
  'test_adapters.py': 'Adapters',
  'test_scaffolder.py': 'Package writer',
  'test_validator.py': 'Validator',
  'test_validator_integration.py': 'Validator in Docker',
  'test_full_pipeline_live.py': 'End-to-end run',
};

export const FAULT_DRILL_COPY: Record<string, { name: string; proves: string }> = {
  rf_1_commit_hash: {
    name: 'Short commit hash',
    proves: 'Rejected before any Docker build',
  },
  rf_2_duplicate_axis: {
    name: 'Duplicate variation axis',
    proves: 'Rejected, then the ideator stops after its retries',
  },
  rf_3_unverified_flag: {
    name: 'Reference solution fails the oracle',
    proves: 'Task is marked Unverified instead of shipped',
  },
  rf_4_harbor_025_layout: {
    name: 'Harbor folder layout',
    proves: 'All 10 files written; instruction hides internal fields',
  },
  rf_5_docker_unavailable: {
    name: 'Docker is not running',
    proves: 'Stops with an instruction to start Docker',
  },
};

export const SOURCE_COPY = {
  title: 'Source code',
  copy: 'Copy',
  copied: 'Copied',
  download: 'Download file',
  groups: { pipeline: 'Pipeline', adapters: 'Adapters', tests: 'Tests', fixtures: 'Test fixtures' },
  defaultDescription: 'Pipeline source file.',
};

export const SOURCE_DESCRIPTIONS: Record<string, string> = {
  'pipeline/cli.py': 'Command-line entry point: parses flags and runs a batch.',
  'pipeline/ictf_config.py': 'Pipeline settings and the 40-character commit check.',
  'pipeline/task_ideator.py': 'Asks the model for feature ideas and enforces scope rules.',
  'pipeline/reference_solver.py': 'Writes the reference solution and retries when Docker rejects it.',
  'pipeline/batch.py': 'Runs the whole line: ideate, guard variation, solve, package, validate.',
  'pipeline/scaffolder.py': 'Writes each Harbor task folder: instruction, task.toml, Dockerfile, patch and tests.',
  'pipeline/validator.py': 'Runs the nop and oracle Docker trials and records the verdict.',
  'pipeline/groq_client.py': 'Model API client with retries and JSON checks.',
  'pipeline/repo_analyzer.py': 'Reads the repository: modules, symbols and existing tests.',
  'pipeline/adapters/base.py': 'The adapter contract every repository plugs into.',
  'pipeline/adapters/click_adapter.py': 'Adapter for pallets/click at the pinned commit.',
};

export const STATION_COUNTS = {
  ideate: (s: { ideas: number }) => ({ main: `${s.ideas} ideas` }),
  novelty: (s: { fresh: number; ideas: number }) => ({
    main: `${s.fresh} new`,
    sub: s.ideas - s.fresh > 0 ? `${s.ideas - s.fresh} already in click` : undefined,
  }),
  variation: (s: { unique: number; rejected: number }) => ({
    main: `${s.unique} unique`,
    sub: s.rejected > 0 ? `${s.rejected} rejected` : undefined,
  }),
  solver: (s: { solved: number; retries: number; total: number }) => ({
    main: `${s.solved} solved`,
    sub: s.retries > 0 ? `${s.retries} ${s.retries === 1 ? 'retry' : 'retries'}` : undefined,
  }),
  package: (s: { built: number }) => ({ main: `${s.built} built` }),
  docker: (s: { ran: number }) => ({ main: `${s.ran} ran` }),
  harbor: (s: { nop: number | null; oracle: number | null; verified: number; total: number }) =>
    s.nop !== null && s.oracle !== null
      ? { main: `nop ${s.nop.toFixed(1)}`, sub: `oracle ${s.oracle.toFixed(1)}` }
      : { main: `${s.verified} of ${s.total} verified` },
  mutation: (s: { mutation: { caught: number; total: number } | null }) => STATION_MUTATION(s.mutation),
};

export const STATION_MUTATION = (m: { caught: number; total: number } | null) =>
  m && m.total > 0 ? { main: `${m.caught} of ${m.total}`, sub: 'mutants caught' } : { main: 'Not run' };

export const VARIATION_COPY = {
  title: 'Variation map',
  intro: 'Each task changes a different part of click. A column with one mark means no two tasks overlap.',
  areasCovered: (covered: number, total: number) => `${covered} of ${total} areas covered`,
  distinctAxes: (distinct: number, total: number) => `${distinct} of ${total} distinct axes`,
  matrix: 'Coverage by click area',
  area: 'Click area',
  task: (n: number) => `Task ${n}`,
  unassigned: 'No task yet',
  breakdown: 'Task by task',
  columns: { task: 'Task', area: 'Click area', axis: 'Variation axis', modules: 'Modules', rewards: 'Before → after', tests: 'Feature / regression', mutation: 'Mutants caught' },
  emptyTitle: 'Nothing to map yet',
  emptyBody: 'Load results or run a sample batch to see how the tasks spread across click.',
};

export const FLOW_COPY = {
  title: 'How the factory works',
  meta: 'Matches docs/TECHNICAL.md',
  copySvg: 'Copy SVG',
  copied: 'Copied',
  downloadSvg: 'Download SVG',
};

export const EVIDENCE_COPY = {
  title: 'Evidence files',
  meta: (n: number) => `${n} file${n === 1 ? '' : 's'}`,
  intro: 'Harbor logs, reward tables, lint output and mutation reports read from the evidence folders.',
  empty: (dirs: string[]) =>
    `No evidence files found in ${dirs.length ? dirs.join(', ') : 'the evidence folders'} yet. They appear after you run the pipeline and Harbor validation.`,
  reload: 'Reload',
  categories: {
    lint: 'Harbor lint',
    mutation: 'Mutation report',
    validation: 'Validation report',
    harbor_log: 'Harbor log',
    rewards: 'Rewards',
    docs: 'Notes',
    other: 'Other',
  } as Record<string, string>,
};
