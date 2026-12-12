export type VerdictStatus = "PASS" | "FAIL" | "SKIP";

export interface StepVerdict {
  stepId: string; // e.g. "W29.1"
  status: VerdictStatus;
  observed?: string;
  findingId?: string; // e.g. "R4-F1"
}

export interface RoundRecord {
  round: number;
  subject: string;
  env: string;
  startedAt: string;
  completedAt?: string;
  walkIds: string[];
}

export interface VerdictRecord extends StepVerdict {
  round: number;
  subject: string;
  durationMs?: number;
  recordedAt: string;
}

export interface FindingRecord {
  id: string; // e.g. "R4-F1"
  round: number;
  stepId: string;
  summary: string;
  severity?: "low" | "medium" | "high" | "critical";
  status: "open" | "resolved";
  createdAt: string;
}

export interface StableGateInfo {
  stepId: string;
  consecutivePasses: number;
  rounds: number[];
}
