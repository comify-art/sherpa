export interface PersonRole {
  role: string;
  hosts: Record<string, string>;
  window: string;
  linkSource?: string;
}

export interface WalkStep {
  walkId: string;
  stepNumber: number;
  title: string;
  actions: string[];
  expect: string[];
}

export interface Walk {
  id: string;
  title: string;
  phase: number;
  filePath?: string;
  persons: string[];
  needs: string;
  leaves: string;
  designLink?: string;
  gate?: string;
  steps: WalkStep[];
}

export interface PhaseSummary {
  phase: number;
  title: string;
  filePath: string;
  declaredWalks: string[];
  leaves?: string;
  tableIssues?: SetupTableRowIssue[];
}

export interface SetupTableRowIssue {
  line: number;
  message: string;
}

export interface WalkParseResult {
  walks: Walk[];
  people: PersonRole[];
  phases: PhaseSummary[];
  setupIssues?: SetupTableRowIssue[];
}

export interface LintDiagnostic {
  severity: "error" | "warning";
  rule: string;
  message: string;
  filePath?: string;
  walkId?: string;
  stepNumber?: number;
  line?: number;
}

export interface WalkLintOptions {
  maxProceduralWords?: number;
  maxStepsPerWalk?: number;
  maxConcurrentWindows?: number;
  maxActionsPerStep?: number;
  maxWindowsPerAction?: number;
}

export interface WalkLintResult {
  ok: boolean;
  errorCount: number;
  warningCount: number;
  walkCount: number;
  stepCount: number;
  diagnostics: LintDiagnostic[];
}

export interface WalksConfig {
  dir?: string;
  setup?: string;
  roundsDir?: string;
  testsDir?: string;
  roundHeader?: string;
  maxStepsPerWalk?: number;
  maxActionsPerStep?: number;
  maxWindowsPerAction?: number;
  linkCommand?: string;
  environments?: Record<string, Record<string, string>>;
}
