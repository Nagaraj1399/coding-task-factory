export interface PipelineConfig {
  repo_root: string;
  package_dir: string;
  test_dir: string;
  task_count: number;
  model: string;
  out_dir: string;
  max_ideation_retries: number;
  adapter: string;
  repo_url: string;
  base_commit: string;
  license: string;
  language: string;
  test_command: string;
}

export interface ModuleAstSummary {
  path: string;
  classes: string[];
  functions: string[];
  lines: number;
  content: string;
}

export interface RepoSummary {
  repo_name: string;
  repo_url: string;
  repo_root: string;
  package_dir: string;
  test_dir: string;
  commit_sha: string;
  used_axes: string[];
  covered_feature_areas: string[];
  modules: ModuleAstSummary[];
  existing_tests: string[];
}

export interface TaskSpec {
  feature_id: string;
  title: string;
  context: string;
  varies_axis: string;
  requirements: string[];
  acceptance_criteria: string[];
  public_api_signatures: string[];
  feature_test_ideas: string[];
  regression_risk_notes: string;
}

export interface TrialResult {
  trial_type: 'oracle' | 'baseline';
  exit_code: number;
  reward: number;
  passed_tests: number;
  failed_tests: number;
  duration_ms: number;
  full_output: string;
}

export interface ValidationReport {
  feature_id: string;
  docker_image: string;
  verdict: {
    task_is_solvable: boolean;
    feature_test_discriminates: boolean;
    regression_isolated: boolean;
  };
  oracle_trial: TrialResult;
  baseline_trial: TrialResult;
}

export interface AttemptTrace {
  attempt: number;
  status: 'failed' | 'passed';
  summary: string;
  pytest_output: string;
  duration_ms: number;
}

export interface ReferenceAttempt {
  files: Record<string, string>;
  solution_patch: string;
  feature_test_code: string;
  attempts_used: number;
  verified: boolean;
  last_failure_output: string | null;
  traces: AttemptTrace[];
}

export interface HarborTaskFiles {
  'instruction.md': string;
  'task.toml': string;
  'environment/Dockerfile': string;
  'solution/solve.sh': string;
  'solution/solution.patch': string;
  'tests/test.sh': string;
  feature_test_path: string;
  feature_test_code: string;
  'tests/fail_to_pass.json': string;
  'tests/pass_to_pass.json': string;
  'tests/compute_reward.py': string;
}

export interface TaskOutcome {
  feature_id: string;
  title: string;
  varies_axis: string;
  verified: boolean;
  status_label: 'PASS' | 'UNVERIFIED';
  attempts_used: number;
  task_dir: string;
  spec: TaskSpec;
  reference_attempt: ReferenceAttempt;
  validation_report: ValidationReport;
  harbor_files: HarborTaskFiles;
}

export interface IdeationEvent {
  slot: number;
  attempt: number;
  proposed_axis: string;
  accepted: boolean;
  reason: string;
}

export interface BatchResult {
  config: PipelineConfig;
  adapter_used: string;
  commit_sha: string;
  tasks: TaskOutcome[];
  ideation_log: IdeationEvent[];
  tasks_jsonl: string;
  summary_table: string;
  output_mode: 'clean_replace' | 'idempotent_reuse';
  generated_at: string;
}

export interface ResilienceScenarioResult {
  id: string;
  title: string;
  passed: boolean;
  error_type: string;
  message: string;
  details: string[];
}

export interface PythonModuleFile {
  path: string;
  taskGroup:
    | 'Task 1: Config & CLI'
    | 'Task 2: Self-Healing Solver'
    | 'Task 3: Batch & Summary'
    | 'Task 4: Robust Groq Client'
    | 'Task 5: Adapter Seam'
    | 'Tests (tests_pipeline)'
    | 'Core & Fixtures';
  description: string;
  code: string;
}

export interface PythonTestCaseResult {
  file: string;
  name: string;
  markers: string[];
  status: 'PASSED' | 'FAILED' | 'SKIPPED';
  duration_ms: number;
  detail: string | null;
}

export interface PythonTestSuiteRun {
  marker_filter: string;
  has_docker: boolean;
  has_groq_key: boolean;
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    duration_ms: number;
  };
  tests: PythonTestCaseResult[];
}
