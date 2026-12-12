import fs from "node:fs";
import path from "node:path";
import { formatLocalTimestamp } from "../cli-core/time.js";
import type {
  FindingRecord,
  RoundRecord,
  StableGateInfo,
  StepVerdict,
  VerdictRecord,
} from "./types.js";

export class SherpaStore {
  readonly storeDir: string;

  constructor(baseDir: string, storeDirName = ".sherpa") {
    this.storeDir = path.resolve(baseDir, storeDirName);
  }

  private get roundsPath(): string {
    return path.join(this.storeDir, "rounds.jsonl");
  }

  private get verdictsPath(): string {
    return path.join(this.storeDir, "verdicts.jsonl");
  }

  private get findingsPath(): string {
    return path.join(this.storeDir, "findings.jsonl");
  }

  private ensureDir(): void {
    fs.mkdirSync(this.storeDir, { recursive: true });
  }

  private appendJsonl<T>(filePath: string, record: T): void {
    this.ensureDir();
    fs.appendFileSync(filePath, JSON.stringify(record) + "\n", "utf8");
  }

  private readJsonl<T>(filePath: string): T[] {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const raw = fs.readFileSync(filePath, "utf8");
    const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);
    return lines.map((line) => JSON.parse(line) as T);
  }

  recordRoundStart(input: {
    round: number;
    subject?: string;
    env: string;
    walkIds?: string[];
    startedAt?: string;
  }): RoundRecord {
    const record: RoundRecord = {
      round: input.round,
      subject: input.subject ?? "walk",
      env: input.env,
      startedAt: input.startedAt ?? formatLocalTimestamp(),
      walkIds: input.walkIds ?? [],
    };
    this.appendJsonl(this.roundsPath, record);
    return record;
  }

  completeRound(
    round: number,
    subject = "walk",
    completedAt = formatLocalTimestamp()
  ): RoundRecord | undefined {
    const existing = this.listRounds(subject).find((r) => r.round === round);
    if (!existing) {
      return undefined;
    }
    const updated: RoundRecord = {
      ...existing,
      completedAt,
    };
    this.appendJsonl(this.roundsPath, updated);
    return updated;
  }

  listRounds(subject?: string): RoundRecord[] {
    const all = this.readJsonl<RoundRecord>(this.roundsPath);
    const byKey = new Map<string, RoundRecord>();
    for (const r of all) {
      if (subject && r.subject !== subject) continue;
      byKey.set(`${r.subject}:${r.round}`, r);
    }
    return [...byKey.values()].sort((a, b) => a.round - b.round);
  }

  recordVerdict(input: {
    round: number;
    subject?: string;
    verdict: StepVerdict;
    durationMs?: number;
    recordedAt?: string;
  }): VerdictRecord {
    const record: VerdictRecord = {
      ...input.verdict,
      round: input.round,
      subject: input.subject ?? "walk",
      durationMs: input.durationMs,
      recordedAt: input.recordedAt ?? formatLocalTimestamp(),
    };
    this.appendJsonl(this.verdictsPath, record);
    return record;
  }

  recordVerdicts(
    round: number,
    verdicts: StepVerdict[],
    subject = "walk"
  ): VerdictRecord[] {
    return verdicts.map((verdict) =>
      this.recordVerdict({ round, subject, verdict })
    );
  }

  getRoundVerdicts(round: number, subject = "walk"): VerdictRecord[] {
    const all = this.readJsonl<VerdictRecord>(this.verdictsPath);
    const byStep = new Map<string, VerdictRecord>();
    for (const v of all) {
      if (v.round === round && v.subject === subject) {
        byStep.set(v.stepId, v);
      }
    }
    return [...byStep.values()];
  }

  getBaselineVerdicts(round: number, subject = "walk"): StepVerdict[] {
    return this.getRoundVerdicts(round, subject).map((v) => ({
      stepId: v.stepId,
      status: v.status,
      ...(v.observed !== undefined ? { observed: v.observed } : {}),
      ...(v.findingId !== undefined ? { findingId: v.findingId } : {}),
    }));
  }

  recordFinding(input: {
    round: number;
    stepId: string;
    summary: string;
    severity?: "low" | "medium" | "high" | "critical";
    status?: "open" | "resolved";
    id?: string;
    createdAt?: string;
  }): FindingRecord {
    const existingForRound = this.listFindings(input.round);
    const nextIndex = existingForRound.length + 1;
    const record: FindingRecord = {
      id: input.id ?? `R${input.round}-F${nextIndex}`,
      round: input.round,
      stepId: input.stepId,
      summary: input.summary,
      severity: input.severity,
      status: input.status ?? "open",
      createdAt: input.createdAt ?? formatLocalTimestamp(),
    };
    this.appendJsonl(this.findingsPath, record);
    return record;
  }

  listFindings(round?: number): FindingRecord[] {
    const all = this.readJsonl<FindingRecord>(this.findingsPath);
    const byId = new Map<string, FindingRecord>();
    for (const f of all) {
      if (round !== undefined && f.round !== round) continue;
      byId.set(f.id, f);
    }
    return [...byId.values()];
  }

  getStableGates(
    options: { minRounds?: number; subject?: string } = {}
  ): StableGateInfo[] {
    const minRounds = options.minRounds ?? 2;
    const subject = options.subject ?? "walk";
    const rounds = this.listRounds(subject);
    if (rounds.length < minRounds) {
      return [];
    }

    // Consider all rounds in descending order to find consecutive passes from the latest round
    const descRounds = [...rounds].sort((a, b) => b.round - a.round);
    const verdictsByRound = new Map<number, Map<string, VerdictRecord>>();
    const allStepIds = new Set<string>();

    for (const r of descRounds) {
      const stepMap = new Map<string, VerdictRecord>();
      for (const v of this.getRoundVerdicts(r.round, subject)) {
        stepMap.set(v.stepId, v);
        allStepIds.add(v.stepId);
      }
      verdictsByRound.set(r.round, stepMap);
    }

    const stable: StableGateInfo[] = [];
    for (const stepId of [...allStepIds].sort()) {
      const passingRounds: number[] = [];
      for (const r of descRounds) {
        const verdict = verdictsByRound.get(r.round)?.get(stepId);
        if (verdict && verdict.status === "PASS") {
          passingRounds.push(r.round);
        } else {
          break;
        }
      }
      if (passingRounds.length >= minRounds) {
        stable.push({
          stepId,
          consecutivePasses: passingRounds.length,
          rounds: passingRounds.reverse(),
        });
      }
    }

    return stable;
  }
}
