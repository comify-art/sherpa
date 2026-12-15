import fs from "node:fs";
import path from "node:path";
import { ExitCode, SherpaError } from "../../cli-core/index.js";
import { formatLocalTimestamp, getLocalTimeZone } from "../../cli-core/time.js";
import { SherpaStore } from "../../store/index.js";
import type {
  FindingRecord,
  StableGateInfo,
  StepVerdict,
} from "../../store/types.js";
import type { WalkParseResult } from "./schema.js";

export interface RoundInitResult {
  round: number;
  env: string;
  subject: string;
  filePath: string;
  walkIds: string[];
  stepCount: number;
  dryRun: boolean;
  content: string;
}

export function renderRoundLogMarkdown(options: {
  round: number;
  env: string;
  subject: string;
  project?: string;
  startedAt: string;
  parsed: WalkParseResult;
  header?: string;
}): string {
  const { round, env, project, startedAt, parsed, header } = options;
  const timeZone = getLocalTimeZone();
  const startedDisplay = startedAt.includes("(")
    ? startedAt
    : `${startedAt} (${timeZone})`;
  const walkIds = parsed.walks.map((w) => w.id);
  const lines: string[] = header
    ? [header.trimEnd(), ""]
    : [
        `# Walk Round ${round} (${env})`,
        "",
        `- **Project:** ${project ?? "default"}`,
        `- **Environment:** ${env}`,
        `- **Started:** ${startedDisplay}`,
        `- **Walks:** ${walkIds.join(", ") || "none"}`,
        "",
      ];

  for (const walk of parsed.walks) {
    lines.push(`## ${walk.id} — ${walk.title}`);
    lines.push("");
    if (walk.persons.length > 0) {
      lines.push(`- **Persons:** ${walk.persons.join(" · ")}`);
    }
    if (walk.needs) {
      lines.push(`- **Needs:** ${walk.needs}`);
    }
    if (walk.leaves) {
      lines.push(`- **Leaves:** ${walk.leaves}`);
    }
    lines.push("- **Steps:**");
    for (const step of walk.steps) {
      lines.push(`  - [ ] \`${walk.id}.${step.stepNumber}\` — ${step.title}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

const WALKS_START_MARKER = "<!-- sherpa:walks:start -->";

function extractPreservedHeader(filePath: string): string | undefined {
  if (!fs.existsSync(filePath)) return undefined;
  const existing = fs.readFileSync(filePath, "utf8");
  const markerIdx = existing.indexOf(WALKS_START_MARKER);
  if (markerIdx >= 0) {
    return existing.slice(0, markerIdx + WALKS_START_MARKER.length);
  }
  return undefined;
}

export function initRound(options: {
  round: number;
  env: string;
  subject?: string;
  project?: string;
  baseDir: string;
  roundsDir: string;
  filePath?: string;
  header?: string;
  parsed: WalkParseResult;
  dryRun: boolean;
  startedAt?: string;
}): RoundInitResult {
  const subject = options.subject ?? "walk";
  const startedAt = options.startedAt ?? formatLocalTimestamp();
  const filePath = options.filePath
    ? path.resolve(options.filePath)
    : path.resolve(options.roundsDir, `${subject}-round-${options.round}.md`);

  const header = options.header ?? extractPreservedHeader(filePath);

  const content = renderRoundLogMarkdown({
    round: options.round,
    env: options.env,
    subject,
    project: options.project,
    startedAt,
    parsed: options.parsed,
    header,
  });

  const walkIds = options.parsed.walks.map((w) => w.id);
  const stepCount = options.parsed.walks.reduce(
    (sum, w) => sum + w.steps.length,
    0
  );

  if (!options.dryRun) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, "utf8");
    const store = new SherpaStore(options.baseDir);
    store.recordRoundStart({
      round: options.round,
      subject,
      env: options.env,
      walkIds,
      startedAt,
    });
  }

  return {
    round: options.round,
    env: options.env,
    subject,
    filePath,
    walkIds,
    stepCount,
    dryRun: options.dryRun,
    content,
  };
}

export interface GateCoverageEntry {
  gateId: string;
  walkId: string;
  stepNumber: number;
  title: string;
  covered: boolean;
  testFiles: string[];
}

export interface GateCoverageResult {
  total: number;
  coveredCount: number;
  uncoveredCount: number;
  coveragePercent: number;
  gates: GateCoverageEntry[];
}

function collectTestFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === "dist") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTestFiles(full));
    } else if (
      entry.isFile() &&
      /\.(spec|test)\.(ts|mts|js|mjs)$/.test(entry.name)
    ) {
      results.push(full);
    }
  }
  return results;
}

export function computeGateCoverage(options: {
  parsed: WalkParseResult;
  testsDir: string;
}): GateCoverageResult {
  const tagMap = new Map<string, Set<string>>();
  const testFiles = collectTestFiles(options.testsDir);

  for (const file of testFiles) {
    const content = fs.readFileSync(file, "utf8");
    const matches = content.matchAll(/@(W\d+\.\d+)\b/g);
    for (const m of matches) {
      const tag = m[1];
      if (!tagMap.has(tag)) {
        tagMap.set(tag, new Set());
      }
      tagMap.get(tag)!.add(file);
    }
  }

  const gates: GateCoverageEntry[] = [];
  for (const walk of options.parsed.walks) {
    for (const step of walk.steps) {
      const gateId = `${walk.id}.${step.stepNumber}`;
      const files = [...(tagMap.get(gateId) ?? [])].sort();
      gates.push({
        gateId,
        walkId: walk.id,
        stepNumber: step.stepNumber,
        title: step.title,
        covered: files.length > 0,
        testFiles: files,
      });
    }
  }

  const total = gates.length;
  const coveredCount = gates.filter((g) => g.covered).length;
  const uncoveredCount = total - coveredCount;
  const coveragePercent =
    total === 0 ? 100 : Math.round((coveredCount / total) * 100);

  return {
    total,
    coveredCount,
    uncoveredCount,
    coveragePercent,
    gates,
  };
}

export interface GateStableResult {
  minRounds: number;
  subject: string;
  stableGates: StableGateInfo[];
}

export function queryStableGates(options: {
  baseDir: string;
  minRounds?: number;
  subject?: string;
}): GateStableResult {
  const minRounds = options.minRounds ?? 2;
  const subject = options.subject ?? "walk";
  const store = new SherpaStore(options.baseDir);
  const stableGates = store.getStableGates({ minRounds, subject });
  return {
    minRounds,
    subject,
    stableGates,
  };
}

export interface ParsedRoundFinding {
  id: string;
  stepId: string;
  expected: string;
  observed: string;
}

export interface RoundRecordResult {
  round: number;
  subject: string;
  filePath: string;
  passCount: number;
  failCount: number;
  skipCount: number;
  openCount: number;
  openSteps: string[];
  verdicts: StepVerdict[];
  findings: ParsedRoundFinding[];
  dryRun: boolean;
}

export function parseRoundLogMarkdown(markdown: string): {
  verdicts: StepVerdict[];
  findings: ParsedRoundFinding[];
  openSteps: string[];
} {
  const lines = markdown.split(/\r?\n/);
  const verdicts: StepVerdict[] = [];
  const findings: ParsedRoundFinding[] = [];
  const openSteps: string[] = [];
  let inFindings = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^##\s+Findings\b/i.test(trimmed)) {
      inFindings = true;
      continue;
    }
    if (inFindings && /^##\s+/.test(trimmed)) {
      inFindings = false;
    }

    if (inFindings) {
      if (!trimmed || trimmed.startsWith("|---") || trimmed.startsWith("---")) {
        continue;
      }
      const rawCells = trimmed
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim());
      if (
        rawCells.length >= 4 &&
        /^R\d+-F\d+$/i.test(rawCells[0]) &&
        rawCells[0].toLowerCase() !== "id"
      ) {
        findings.push({
          id: rawCells[0],
          stepId: rawCells[1],
          expected: rawCells[2],
          observed: rawCells[3],
        });
      }
      continue;
    }

    const stepMatch = /^-\s+\[([ xX])\]\s+`?(W\d+\.\d+)`?(.*)$/.exec(trimmed);
    if (stepMatch) {
      const checked = stepMatch[1].toLowerCase() === "x";
      const stepId = stepMatch[2];
      const rest = stepMatch[3] ?? "";
      const findingMatch = /\b(R\d+-F\d+)\b/.exec(rest);
      const isSkip = /\bSKIP\b/i.test(rest);
      if (!checked && !isSkip && !findingMatch) {
        openSteps.push(stepId);
      }
      verdicts.push({
        stepId,
        status: isSkip ? "SKIP" : checked ? "PASS" : "FAIL",
        ...(findingMatch ? { findingId: findingMatch[1] } : {}),
      });
    }
  }

  const findingByStep = new Map<string, ParsedRoundFinding>();
  for (const f of findings) {
    findingByStep.set(f.stepId, f);
  }
  const openSet = new Set(openSteps);
  for (const v of verdicts) {
    const f = findingByStep.get(v.stepId);
    if (f) {
      if (!v.findingId) v.findingId = f.id;
      if (!v.observed) v.observed = f.observed;
      openSet.delete(v.stepId);
    }
  }

  return { verdicts, findings, openSteps: [...openSet] };
}

function inferRoundMetaFromLog(markdown: string, fallbackEnv = "local"): {
  env: string;
  startedAt: string;
} {
  const envMatch = /^-\s+\*\*Environment:\*\*\s*(.+)$/im.exec(markdown);
  const startedMatch = /^-\s+\*\*Started:\*\*\s*(.+)$/im.exec(markdown);
  return {
    env: envMatch ? envMatch[1].trim() : fallbackEnv,
    startedAt: startedMatch ? startedMatch[1].trim() : formatLocalTimestamp(),
  };
}

export function recordRoundFromLog(options: {
  round: number;
  subject?: string;
  env?: string;
  baseDir: string;
  filePath: string;
  dryRun: boolean;
}): RoundRecordResult {
  const subject = options.subject ?? "walk";
  if (!fs.existsSync(options.filePath)) {
    throw new SherpaError(
      `Round log not found: ${options.filePath}`,
      ExitCode.NOT_FOUND,
      "ROUND_LOG_NOT_FOUND"
    );
  }

  const markdown = fs.readFileSync(options.filePath, "utf8");
  const { verdicts, findings, openSteps } = parseRoundLogMarkdown(markdown);

  if (!options.dryRun) {
    const store = new SherpaStore(options.baseDir);
    const hasRound = store
      .listRounds(subject)
      .some((r) => r.round === options.round);
    if (!hasRound) {
      const inferred = inferRoundMetaFromLog(markdown, options.env ?? "local");
      const walkIds = [
        ...new Set(verdicts.map((v) => v.stepId.split(".")[0]).filter(Boolean)),
      ];
      store.recordRoundStart({
        round: options.round,
        subject,
        env: inferred.env,
        walkIds,
        startedAt: inferred.startedAt,
      });
    }
    store.recordVerdicts(options.round, verdicts, subject);
    const existingIds = new Set(
      store.listFindings(options.round).map((f) => f.id)
    );
    for (const f of findings) {
      if (!existingIds.has(f.id)) {
        store.recordFinding({
          round: options.round,
          stepId: f.stepId,
          summary: `${f.expected} -> ${f.observed}`,
          id: f.id,
        });
      }
    }
    store.completeRound(options.round, subject);
  }

  return {
    round: options.round,
    subject,
    filePath: options.filePath,
    passCount: verdicts.filter((v) => v.status === "PASS").length,
    failCount: verdicts.filter((v) => v.status === "FAIL").length,
    skipCount: verdicts.filter((v) => v.status === "SKIP").length,
    openCount: openSteps.length,
    openSteps,
    verdicts,
    findings,
    dryRun: options.dryRun,
  };
}

export interface RoundSummaryEntry {
  round: number;
  subject: string;
  env: string;
  startedAt: string;
  completedAt?: string;
  passCount: number;
  failCount: number;
  skipCount: number;
  totalSteps: number;
  findings: FindingRecord[];
  verdicts?: StepVerdict[];
}

export interface RoundReportResult {
  subject: string;
  rounds: RoundSummaryEntry[];
}

export function getRoundReport(options: {
  baseDir: string;
  round?: number;
  subject?: string;
  summary?: boolean;
}): RoundReportResult {
  const subject = options.subject ?? "walk";
  const store = new SherpaStore(options.baseDir);
  const allRounds = store.listRounds(subject);

  const roundNumbers = new Set<number>(allRounds.map((r) => r.round));
  if (options.round !== undefined) {
    const hasRound =
      roundNumbers.has(options.round) ||
      store.getBaselineVerdicts(options.round, subject).length > 0;
    if (!hasRound) {
      throw new SherpaError(
        `No recorded data found for round ${options.round}.`,
        ExitCode.NOT_FOUND,
        "ROUND_NOT_FOUND"
      );
    }
  }

  const targetNumbers =
    options.round !== undefined
      ? [options.round]
      : [...roundNumbers].sort((a, b) => a - b);

  const byRound = new Map(allRounds.map((r) => [r.round, r]));
  const rounds: RoundSummaryEntry[] = targetNumbers.map((roundNum) => {
    const meta = byRound.get(roundNum);
    const verdicts = store.getBaselineVerdicts(roundNum, subject);
    const findings = store.listFindings(roundNum);
    return {
      round: roundNum,
      subject,
      env: meta?.env ?? "unknown",
      startedAt: meta?.startedAt ?? "",
      ...(meta?.completedAt ? { completedAt: meta.completedAt } : {}),
      passCount: verdicts.filter((v) => v.status === "PASS").length,
      failCount: verdicts.filter((v) => v.status === "FAIL").length,
      skipCount: verdicts.filter((v) => v.status === "SKIP").length,
      totalSteps: verdicts.length,
      findings,
      ...(options.round !== undefined && !options.summary ? { verdicts } : {}),
    };
  });

  return {
    subject,
    rounds,
  };
}
