import fs from "node:fs";
import path from "node:path";
import { formatLocalTimestamp, getLocalTimeZone } from "../../cli-core/time.js";
import { SherpaStore } from "../../store/index.js";
import type { StableGateInfo } from "../../store/types.js";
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
}): string {
  const { round, env, project, startedAt, parsed } = options;
  const timeZone = getLocalTimeZone();
  const startedDisplay = startedAt.includes("(")
    ? startedAt
    : `${startedAt} (${timeZone})`;
  const walkIds = parsed.walks.map((w) => w.id);
  const lines: string[] = [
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

export function initRound(options: {
  round: number;
  env: string;
  subject?: string;
  project?: string;
  baseDir: string;
  roundsDir: string;
  parsed: WalkParseResult;
  dryRun: boolean;
  startedAt?: string;
}): RoundInitResult {
  const subject = options.subject ?? "walk";
  const startedAt = options.startedAt ?? formatLocalTimestamp();
  const filePath = path.resolve(
    options.roundsDir,
    `${subject}-round-${options.round}.md`
  );

  const content = renderRoundLogMarkdown({
    round: options.round,
    env: options.env,
    subject,
    project: options.project,
    startedAt,
    parsed: options.parsed,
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
