import fs from "node:fs";
import { ExitCode, SherpaError } from "../../cli-core/index.js";
import { SherpaStore } from "../../store/index.js";
import type { StepVerdict, VerdictStatus } from "../../store/types.js";

export interface EvalMismatch {
  stepId: string;
  baselineStatus: VerdictStatus;
  actualStatus: VerdictStatus | "MISSING";
  kind: "regression" | "improvement" | "mismatch" | "missing";
  observed?: string;
}

export interface EvalRunResult {
  ok: boolean;
  baselineRound: number;
  targetRound?: number;
  verdictsPath?: string;
  totalBaseline: number;
  matched: number;
  regressions: number;
  improvements: number;
  failingSteps: number;
  mismatches: EvalMismatch[];
}

export function loadVerdictsFromFile(filePath: string): StepVerdict[] {
  if (!fs.existsSync(filePath)) {
    throw new SherpaError(
      `Verdicts file not found: ${filePath}`,
      ExitCode.NOT_FOUND,
      "VERDICTS_NOT_FOUND"
    );
  }
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown;
  const list = Array.isArray(raw)
    ? raw
    : raw &&
        typeof raw === "object" &&
        Array.isArray((raw as { verdicts?: unknown }).verdicts)
      ? (raw as { verdicts: unknown[] }).verdicts
      : null;

  if (!list) {
    throw new SherpaError(
      `Invalid verdicts JSON in ${filePath}: expected StepVerdict[] or { verdicts: StepVerdict[] }`,
      ExitCode.USAGE,
      "INVALID_VERDICTS_JSON"
    );
  }

  return list.map((item) => {
    const obj = item as Partial<StepVerdict>;
    if (
      !obj ||
      typeof obj.stepId !== "string" ||
      (obj.status !== "PASS" && obj.status !== "FAIL" && obj.status !== "SKIP")
    ) {
      throw new SherpaError(
        `Invalid StepVerdict entry in ${filePath}: expected { stepId, status }`,
        ExitCode.USAGE,
        "INVALID_VERDICTS_JSON"
      );
    }
    return {
      stepId: obj.stepId,
      status: obj.status,
      ...(obj.observed ? { observed: obj.observed } : {}),
      ...(obj.findingId ? { findingId: obj.findingId } : {}),
    };
  });
}

export function evaluateAgainstBaseline(options: {
  baseDir: string;
  baselineRound: number;
  subject?: string;
  targetRound?: number;
  verdictsPath?: string;
  candidateVerdicts?: StepVerdict[];
  strictPass?: boolean;
}): EvalRunResult {
  const subject = options.subject ?? "walk";
  const store = new SherpaStore(options.baseDir);
  const baseline = store.getBaselineVerdicts(options.baselineRound, subject);

  if (baseline.length === 0) {
    throw new SherpaError(
      `No baseline verdicts found for round ${options.baselineRound}. Run "sherpa round record --round ${options.baselineRound}" first.`,
      ExitCode.NOT_FOUND,
      "BASELINE_NOT_FOUND"
    );
  }

  let candidates: StepVerdict[];
  if (options.candidateVerdicts) {
    candidates = options.candidateVerdicts;
  } else if (options.verdictsPath) {
    candidates = loadVerdictsFromFile(options.verdictsPath);
  } else if (options.targetRound !== undefined) {
    candidates = store.getBaselineVerdicts(options.targetRound, subject);
    if (candidates.length === 0) {
      throw new SherpaError(
        `No verdicts found for target round ${options.targetRound}.`,
        ExitCode.NOT_FOUND,
        "TARGET_ROUND_NOT_FOUND"
      );
    }
  } else {
    throw new SherpaError(
      `Provide --verdicts <file> or --round <n> to evaluate against baseline round ${options.baselineRound}.`,
      ExitCode.USAGE,
      "MISSING_CANDIDATE_VERDICTS"
    );
  }

  const candidateByStep = new Map<string, StepVerdict>();
  for (const c of candidates) {
    candidateByStep.set(c.stepId, c);
  }

  let matched = 0;
  let regressions = 0;
  let improvements = 0;
  let failingSteps = 0;
  const mismatches: EvalMismatch[] = [];

  for (const b of baseline) {
    const c = candidateByStep.get(b.stepId);
    if (!c) {
      mismatches.push({
        stepId: b.stepId,
        baselineStatus: b.status,
        actualStatus: "MISSING",
        kind: "missing",
      });
      continue;
    }

    if (c.status === "FAIL") {
      failingSteps += 1;
    }

    if (c.status === b.status) {
      matched += 1;
      continue;
    }

    const kind: EvalMismatch["kind"] =
      b.status === "PASS" && c.status === "FAIL"
        ? "regression"
        : b.status === "FAIL" && c.status === "PASS"
          ? "improvement"
          : "mismatch";

    if (kind === "regression") regressions += 1;
    if (kind === "improvement") improvements += 1;

    mismatches.push({
      stepId: b.stepId,
      baselineStatus: b.status,
      actualStatus: c.status,
      kind,
      ...(c.observed ? { observed: c.observed } : {}),
    });
  }

  const hasDisallowedFailure = options.strictPass ? failingSteps > 0 : false;
  const hasBlockingMismatch = mismatches.some((m) => m.kind !== "improvement");
  const ok = !hasBlockingMismatch && !hasDisallowedFailure;

  return {
    ok,
    baselineRound: options.baselineRound,
    ...(options.targetRound !== undefined
      ? { targetRound: options.targetRound }
      : {}),
    ...(options.verdictsPath ? { verdictsPath: options.verdictsPath } : {}),
    totalBaseline: baseline.length,
    matched,
    regressions,
    improvements,
    failingSteps,
    mismatches,
  };
}
